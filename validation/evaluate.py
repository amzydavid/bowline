"""Evaluate frozen predictions against two independent blinded teacher reviews.
No external dependencies. Does not train a model or issue a validation certificate.
"""
from collections import Counter,defaultdict
import math

LABELS={'acceptable','needs-attention','not-assessable'}
CRITERIA={'overall-technique','projected-elbow-reference'}

def interval(successes,total):
    if not total:return None
    z=1.959963984540054;p=successes/total;d=1+z*z/total
    centre=(p+z*z/(2*total))/d
    half=z*math.sqrt(p*(1-p)/total+z*z/(4*total*total))/d
    return [max(0,centre-half),min(1,centre+half)]

def ratio(a,b):return a/b if b else None

def evaluate(predictions,reviews,criterion):
    if not isinstance(predictions,list) or not isinstance(reviews,list):raise ValueError('Predictions and reviews must be JSON arrays')
    if criterion not in CRITERIA:raise ValueError('Unsupported evaluation criterion')
    indexed={}
    for p in predictions:
        if not isinstance(p,dict) or not all(isinstance(p.get(k),str) and p[k] for k in ['caseId','sourceId','participantId']):raise ValueError('Each prediction needs caseId, sourceId, and participantId')
        if p['caseId'] in indexed:raise ValueError('Duplicate prediction caseId')
        if p.get('criterion')!=criterion or p.get('prediction') not in LABELS|{'abstain'}:raise ValueError('Prediction criterion or label mismatch')
        if not isinstance(p.get('developmentSourceIds'),list) or not all(isinstance(v,str) for v in p['developmentSourceIds']):raise ValueError('Development-source provenance must be a list')
        if p.get('sourceId') in p.get('developmentSourceIds',[]):raise ValueError('Test source overlaps development/calibration source')
        if p.get('split')!='test':raise ValueError('Only a frozen test split may be evaluated')
        indexed[p['caseId']]=p
    grouped=defaultdict(list);seen=set()
    for r in reviews:
        if not isinstance(r,dict) or r.get('caseId') not in indexed:raise ValueError('Review has no matching frozen prediction')
        p=indexed[r['caseId']]
        if r.get('sourceId')!=p['sourceId'] or r.get('criterion')!=criterion:raise ValueError('Review source or criterion mismatch')
        if r.get('label') not in LABELS:raise ValueError('Invalid teacher label')
        if not isinstance(r.get('reviewerId'),str) or not r['reviewerId'].strip():raise ValueError('Missing reviewer identifier')
        if r.get('blindedToPrediction') is not True or r.get('independentOfReferenceAuthor') is not True or r.get('qualificationVerifiedByCoordinator') is not True:raise ValueError('Independent blinded qualified review must be confirmed by the study coordinator')
        key=(r['caseId'],r['reviewerId'])
        if key in seen:raise ValueError('Duplicate reviewer on one case')
        seen.add(key);grouped[r['caseId']].append(r)
    paired=agreed=disagreed=unreviewed=uncertain=overreach=graded_disputed=0;confusion=Counter();per_player=defaultdict(Counter)
    for case,p in indexed.items():
        rows=grouped.get(case,[])
        if len(rows)<2:unreviewed+=1;continue
        paired+=1
        labels={r['label'] for r in rows}
        if len(labels)!=1:
            disagreed+=1;graded_disputed+=p['prediction'] in {'acceptable','needs-attention'};continue
        agreed+=1;truth=next(iter(labels))
        if truth=='not-assessable':
            uncertain+=1;overreach+=p['prediction'] in {'acceptable','needs-attention'};continue
        predicted=p['prediction'] if p['prediction'] in {'acceptable','needs-attention'} else 'abstain'
        confusion[(truth,predicted)]+=1;per_player[p['participantId']][(truth,predicted)]+=1
    good=confusion[('acceptable','acceptable')];false_pass=confusion[('needs-attention','acceptable')]
    detected=confusion[('needs-attention','needs-attention')];false_alarm=confusion[('acceptable','needs-attention')]
    abstained=sum(n for (truth,pred),n in confusion.items() if pred=='abstain');graded=good+false_pass+detected+false_alarm;eligible=graded+abstained
    graded_predictions=sum(p['prediction'] in {'acceptable','needs-attention'} for p in indexed.values())
    participant_counts=Counter(p['participantId'] for p in indexed.values());unknown_participants=sum(p['participantId']=='unidentified' for p in indexed.values())
    independent_cases=not unknown_participants and all(n==1 for n in participant_counts.values())
    return {'criterion':criterion,'status':'insufficient-independent-data' if not paired else 'evaluation-complete-not-a-validation-certificate','overallTechniqueValidated':False,'criterionValidationEstablished':False,
        'dataQuality':{'uniqueSources':len({p['sourceId'] for p in indexed.values()}),'unidentifiedParticipantCases':unknown_participants,'independentCaseIntervalsAvailable':independent_cases and graded>0},
        'counts':{'frozenCases':len(indexed),'teacherReviews':len(reviews),'casesWithTwoOrMoreReviews':paired,'unreviewedOrSingleReview':unreviewed,'consensusCases':agreed,'disputedCases':disagreed,'teacherNotAssessableCases':uncertain,'eligibleBinaryCases':eligible,'gradedCases':graded,'modelGradedCasesAcrossWholeCohort':graded_predictions,'gradesOnDisputedCases':graded_disputed,'gradesOnTeacherUnassessableCases':overreach,'abstainedBinaryCases':abstained,'falseReassuringPasses':false_pass,'falseAlarms':false_alarm,'evaluatedParticipants':len(per_player)},
        'metrics':{'conditionalAccuracy':ratio(good+detected,graded),'conditionalAccuracyWilson95':interval(good+detected,graded) if independent_cases else None,'gradedCoverageOfAllFrozenCases':ratio(graded_predictions,len(indexed)),'consensusGradedFractionOfAllFrozenCases':ratio(graded,len(indexed)),'gradedCoverageOfConsensusBinaryCases':ratio(graded,eligible),'teacherAgreement':ratio(agreed,paired),'faultPrecision':ratio(detected,detected+false_alarm),'faultRecallIncludingAbstentions':ratio(detected,detected+false_pass+confusion[('needs-attention','abstain')]),'falseReassuranceRateIncludingAbstentions':ratio(false_pass,detected+false_pass+confusion[('needs-attention','abstain')])},
        'confusion':[{'teacher':truth,'prediction':pred,'count':confusion[(truth,pred)]} for truth in ['acceptable','needs-attention'] for pred in ['acceptable','needs-attention','abstain']],
        'limitations':['Qualified-review and blinding flags are coordinator attestations, not automatically verified credentials.','Conditional accuracy excludes abstentions; always read it with coverage, disputes, and false reassurance counts.','Wilson intervals assume independent cases and are suppressed for unknown/repeated participants. Correlated clips need participant-group uncertainty analysis.','No threshold or sample count alone certifies teacher-level grading accuracy. No overall grading claim is authorized by this report.']}
