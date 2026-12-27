"""Run a frozen synthetic engine audit and a separate independent-review evaluation.
Exit 2 means real-world technique grading is NOT validated (the expected current result).
Use --report-only for a diagnostic-only run without a release gate.
"""
import argparse
import hashlib
import importlib.util
import json
from pathlib import Path
import sqlite3
import subprocess
import sys
import tempfile
import threading
from datetime import datetime,timezone

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
import server
spec=importlib.util.spec_from_file_location('evaluation',ROOT/'validation'/'evaluate.py');evaluation=importlib.util.module_from_spec(spec);spec.loader.exec_module(evaluation)

def engine_audit():
    with tempfile.TemporaryDirectory(prefix='bowline-validation-') as temporary:
        done=threading.Event();result={}
        class Handler(server.Handler):
            def do_POST(self):
                if self.route()!='/__validation_engine':return super().do_POST()
                if not self.allowed_write():return self.reply(403,{'error':'Local requests only'})
                size=int(self.headers.get('Content-Length','0'))
                if not 0<size<200000:return self.reply(413,{'error':'Result too large'})
                result.update(json.loads(self.rfile.read(size)));self.reply(200,{'ok':True});done.set()
        http=server.create_server(0,Path(temporary)/'isolated.sqlite3');http.RequestHandlerClass=Handler;threading.Thread(target=http.serve_forever,daemon=True).start()
        log=(Path(temporary)/'browser.log').open('w')
        browser=subprocess.Popen(['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','--headless','--no-first-run','--user-data-dir='+str(Path(temporary)/'profile'),f'http://127.0.0.1:{http.server_port}/validation/engine.html'],stdout=log,stderr=log)
        try:
            if not done.wait(40):raise RuntimeError('Engine validation browser did not finish')
            return result
        finally:
            browser.terminate()
            try:browser.wait(timeout=10)
            except subprocess.TimeoutExpired:browser.kill();browser.wait()
            http.shutdown();http.server_close();log.close()

def local_predictions(criterion):
    path=ROOT/'data'/'bowline.sqlite3'
    if not path.exists():return []
    with sqlite3.connect('file:'+str(path)+'?mode=ro',uri=True) as db:rows=db.execute('select id,report from reviews').fetchall()
    predictions=[]
    for identity,raw in rows:
        r=json.loads(raw);status=r.get('judge',{}).get('referenceAssessment',{}).get('status')
        predicted={'within-reference':'acceptable','outside-reference':'needs-attention'}.get(status,'abstain') if criterion=='projected-elbow-reference' else 'abstain'
        predictions.append({'caseId':identity,'sourceId':r.get('source',{}).get('id',identity),'participantId':r.get('context',{}).get('participantId','unidentified'),'split':'test','criterion':criterion,'prediction':predicted,'developmentSourceIds':[]})
    return predictions

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--predictions',type=Path);parser.add_argument('--reviews',type=Path,default=ROOT/'data'/'validation'/'independent-reviews.json');parser.add_argument('--criterion',choices=sorted(evaluation.CRITERIA),default='overall-technique');parser.add_argument('--report-only',action='store_true');parser.add_argument('--output',type=Path,default=ROOT/'validation'/'latest-report.json');args=parser.parse_args()
    if not args.reviews.exists() and args.reviews!=ROOT/'data'/'validation'/'independent-reviews.json':parser.error('The specified independent-review file does not exist')
    engine=engine_audit();predictions=json.loads(args.predictions.read_text()) if args.predictions else local_predictions(args.criterion);reviews=json.loads(args.reviews.read_text()) if args.reviews.exists() else []
    known=json.loads((ROOT/'validation'/'development-sources.json').read_text())['sourceIds']
    for prediction in predictions:
        prediction['developmentSourceIds']=sorted(set(prediction.get('developmentSourceIds',[])+known))
    independent=evaluation.evaluate(predictions,reviews,args.criterion)
    hashes={name:hashlib.sha256((ROOT/name).read_bytes()).hexdigest() for name in ['reference-grading.js','pose-evidence.js','technique-judge.js','pose-quality.js','arm-metrics.js','passage-analysis.js','pose-model.js','pose-config.js','technique-knowledge.js','teacher-coaching.js','validation/evaluate.py','validation/engine-validation.js','validation/development-sources.json','scripts/validate-technique.py']}
    report={'schemaVersion':1,'generatedAt':datetime.now(timezone.utc).isoformat(),'conclusion':'NOT VALIDATED FOR OVERALL TECHNIQUE CORRECTNESS','engineAudit':engine,'measurementAccuracy':{'status':'not-evaluated','independentlyReviewedLandmarks':0,'spatialErrorPixels':None,'reason':'This synthetic audit does not run the pose model or compare it to independent landmark annotations.'},'independentTeacherEvaluation':independent,'implementationHashes':hashes,'inputFingerprints':{'predictions':hashlib.sha256(json.dumps(predictions,sort_keys=True).encode()).hexdigest(),'reviews':hashlib.sha256(json.dumps(reviews,sort_keys=True).encode()).hexdigest()},'nextRequiredEvidence':['Freeze the task, reference criteria, test recordings, and release criteria before independent review.','Obtain at least two blinded qualified violin-teacher reviews per case; retain disagreement and not-assessable labels.','Evaluate on new recordings and multiple players, with calibration/development sources separated from test sources.','Measure localization error against manually reviewed landmarks before treating a chosen pixel tolerance as an accuracy bound.']}
    args.output.parent.mkdir(parents=True,exist_ok=True);args.output.write_text(json.dumps(report,indent=2)+'\n')
    human=f'''# Technique validation result

**NOT VALIDATED for overall technique correctness.**

- Synthetic engine checks: {engine.get('passed',0)}/{engine.get('caseCount',0)} passed.
- Independent teacher reviews: {independent['counts']['teacherReviews']}.
- Real grading accuracy: unavailable without independently reviewed, graded test cases.
- Pose-localization error: not measured in this audit; no independent landmark annotations were used.
- Overall technique grading: not implemented. The app provides movement observations and a conditional elbow-range comparison.

The passed checks exercise known mathematical geometry and rule behavior. They are not violin performance labels and do not demonstrate agreement with teachers.

The audit returns exit code 2 because the evidence requirement is unmet. A release process must explicitly run this check; no deployment permissions are changed. The input fingerprints, exact cases, counts, and limitations are in the accompanying JSON report. Independent qualified teachers must review frozen test recordings without seeing the model's outputs; reviewed landmark coordinates are also needed to validate the coordinate-error assumption.
''';args.output.with_suffix('.md').write_text(human)
    print(f"Engine: {engine.get('passed',0)}/{engine.get('caseCount',0)} synthetic checks passed")
    print(f"Independent teacher reviews: {independent['counts']['teacherReviews']}; conditional accuracy: {independent['metrics']['conditionalAccuracy']}")
    print(report['conclusion']);print('Report:',args.output)
    return 1 if engine.get('status')!='passed' else 0 if args.report_only else 2
if __name__=='__main__':raise SystemExit(main())
