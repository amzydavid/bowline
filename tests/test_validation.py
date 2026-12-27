import importlib.util
from pathlib import Path
import unittest
spec=importlib.util.spec_from_file_location('evaluation',Path(__file__).resolve().parents[1]/'validation'/'evaluate.py');evaluation=importlib.util.module_from_spec(spec);spec.loader.exec_module(evaluation)

class ValidationTests(unittest.TestCase):
    def predictions(self):
        return [{'caseId':str(i),'sourceId':'clip-'+str(i),'participantId':'player-'+str(i//2),'split':'test','criterion':'overall-technique','prediction':label,'developmentSourceIds':[]} for i,label in enumerate(['acceptable','acceptable','needs-attention','needs-attention','abstain','abstain','acceptable'])]
    def reviews(self):
        rows=[]
        for i,label in enumerate(['acceptable','needs-attention','needs-attention','acceptable','needs-attention','not-assessable','acceptable']):
            for reviewer in ['teacher-a','teacher-b']:
                rows.append({'caseId':str(i),'sourceId':'clip-'+str(i),'criterion':'overall-technique','reviewerId':reviewer,'label':'needs-attention' if i==6 and reviewer=='teacher-b' else label,'blindedToPrediction':True,'independentOfReferenceAuthor':True,'qualificationVerifiedByCoordinator':True})
        return rows
    def test_empty_does_not_invent_accuracy(self):
        r=evaluation.evaluate([],[],'overall-technique')
        self.assertEqual(r['status'],'insufficient-independent-data');self.assertIsNone(r['metrics']['conditionalAccuracy']);self.assertIsNone(r['metrics']['conditionalAccuracyWilson95']);self.assertFalse(r['overallTechniqueValidated'])
    def test_confusion_abstention_and_disagreement(self):
        r=evaluation.evaluate(self.predictions(),self.reviews(),'overall-technique');c=r['counts'];m=r['metrics']
        self.assertEqual(c['gradedCases'],4);self.assertEqual(c['abstainedBinaryCases'],1);self.assertEqual(c['disputedCases'],1);self.assertEqual(c['teacherNotAssessableCases'],1);self.assertEqual(c['falseReassuringPasses'],1);self.assertEqual(c['falseAlarms'],1)
        self.assertEqual(m['conditionalAccuracy'],.5);self.assertAlmostEqual(m['gradedCoverageOfAllFrozenCases'],5/7);self.assertAlmostEqual(m['consensusGradedFractionOfAllFrozenCases'],4/7);self.assertEqual(m['gradedCoverageOfConsensusBinaryCases'],.8);self.assertAlmostEqual(m['faultRecallIncludingAbstentions'],1/3)
        self.assertIsNone(m['conditionalAccuracyWilson95']);self.assertEqual(c['gradesOnDisputedCases'],1)
        ci=evaluation.interval(2,4);self.assertLess(ci[0],.5);self.assertGreater(ci[1],.5)
    def test_unreviewed_cases_remain_in_cohort(self):
        r=evaluation.evaluate(self.predictions(),[],'overall-technique')
        self.assertEqual(r['counts']['unreviewedOrSingleReview'],7);self.assertAlmostEqual(r['metrics']['gradedCoverageOfAllFrozenCases'],5/7);self.assertIsNone(r['metrics']['conditionalAccuracy'])
    def test_all_abstained_never_becomes_a_pass(self):
        p=self.predictions()
        for row in p:row['prediction']='abstain'
        r=evaluation.evaluate(p,self.reviews(),'overall-technique');self.assertIsNone(r['metrics']['conditionalAccuracy']);self.assertEqual(r['metrics']['gradedCoverageOfConsensusBinaryCases'],0);self.assertFalse(r['overallTechniqueValidated'])
    def test_rejects_unblinded_duplicate_and_wrong_source(self):
        for name,value in [('blindedToPrediction',False),('sourceId','different-clip'),('criterion','projected-elbow-reference')]:
            rows=self.reviews();rows[0][name]=value
            with self.assertRaises(ValueError):evaluation.evaluate(self.predictions(),rows,'overall-technique')
        rows=self.reviews();rows.append(dict(rows[0]))
        with self.assertRaises(ValueError):evaluation.evaluate(self.predictions(),rows,'overall-technique')
    def test_rejects_calibration_leakage(self):
        p=self.predictions();p[0]['developmentSourceIds']=[p[0]['sourceId']]
        with self.assertRaises(ValueError):evaluation.evaluate(p,self.reviews(),'overall-technique')
        p=self.predictions();p[0]['split']='development'
        with self.assertRaises(ValueError):evaluation.evaluate(p,self.reviews(),'overall-technique')
    def test_overreach_is_not_hidden_by_discarding_uncertain_cases(self):
        p=self.predictions();p[5]['prediction']='acceptable'
        r=evaluation.evaluate(p,self.reviews(),'overall-technique')
        self.assertEqual(r['counts']['gradesOnTeacherUnassessableCases'],1)
        self.assertEqual(r['counts']['modelGradedCasesAcrossWholeCohort'],6)
    def test_uncertainty_interval_requires_independent_participants(self):
        p=self.predictions()
        for row in p:row['participantId']='unique-'+row['caseId']
        r=evaluation.evaluate(p,self.reviews(),'overall-technique');self.assertIsNotNone(r['metrics']['conditionalAccuracyWilson95'])
        p[0]['participantId']='unidentified';self.assertIsNone(evaluation.evaluate(p,self.reviews(),'overall-technique')['metrics']['conditionalAccuracyWilson95'])
if __name__=='__main__':unittest.main()
