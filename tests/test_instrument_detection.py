import base64
import copy
import io
import json
import tempfile
import unittest
import urllib.error
from pathlib import Path
from unittest.mock import patch

import instrument_detection as detection


def request_data():
    image = 'data:image/jpeg;base64,' + base64.b64encode(b'\xff\xd8\xffsample\xff\xd9').decode()
    return {'label': 'sample.mp4', 'frames': [{'time': t, 'image': image} for t in [1, 2, 3]]}


def classification(instrument='violin'):
    present = 'yes' if instrument in ('violin', 'stroh-violin') else 'uncertain' if instrument == 'uncertain' else 'no'
    bowing = 'no' if instrument in ('none', 'guitar') else 'uncertain' if instrument == 'uncertain' else 'yes'
    return {'violinPresent': present, 'instrument': instrument, 'visuallyBowing': bowing,
            'summary': 'Only the visible sampled positions were checked.',
            'evidence': {'violinTimestamps': [1, 2], 'bowingTimestamps': [1, 3]}}


class Response(io.StringIO):
    def __enter__(self): return self
    def __exit__(self, *args): self.close()


def api_result(result=None):
    return Response(json.dumps({'status': 'completed', 'model': 'gpt-5.4-mini-snapshot',
                                'output': [{'content': [{'type': 'output_text', 'text': json.dumps(result or classification())}]}]}))


class DetectionTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = patch.object(detection, 'ROOT', Path(self.temp.name))
        self.root.start()
        self.keys = patch.object(detection, 'credentials', return_value='test-key')
        self.keys.start()
    def tearDown(self):
        self.keys.stop(); self.root.stop(); self.temp.cleanup()
    def test_accepts_any_subject_and_short_passage(self):
        data = request_data(); data['frames'][1]['time'] = 1.05; data['frames'][2]['time'] = 1.1
        self.assertEqual(len(detection.validate_detection_input(data)[0]), 3)
    def test_single_frame_can_establish_presence_not_motion(self):
        data = request_data(); data['frames'] = data['frames'][:1]
        result = classification(); result['visuallyBowing'] = 'uncertain'
        result['evidence'] = {'violinTimestamps': [1], 'bowingTimestamps': []}
        with patch.object(detection.urllib.request, 'urlopen', return_value=api_result(result)):
            checked = detection.detect_instrument(data)
        self.assertEqual(checked['violinPresent'], 'yes')
        self.assertEqual(checked['visuallyBowing'], 'uncertain')
        self.assertEqual(checked['sampledTimestamps'], [1])
    def test_empty_frame_list_is_not_an_observation(self):
        data = request_data(); data['frames'] = []
        self.assertRaises(ValueError, detection.validate_detection_input, data)
    def test_does_not_accept_remote_urls(self):
        data = request_data(); data['frames'][0]['image'] = 'https://example.com/video.jpg'
        self.assertRaises(ValueError, detection.validate_detection_input, data)
    def test_bounds_frames_without_restricting_video_format(self):
        data = request_data(); data['frames'] *= 3
        self.assertRaises(ValueError, detection.validate_detection_input, data)
    def test_rejects_invalid_jpeg(self):
        data = request_data(); data['frames'][0]['image'] = 'data:image/jpeg;base64,aGVsbG8='
        self.assertRaises(ValueError, detection.validate_detection_input, data)
    def test_rejects_nan_and_boolean_times(self):
        for value in [float('nan'), True]:
            data = request_data(); data['frames'][0]['time'] = value
            self.assertRaises(ValueError, detection.validate_detection_input, data)
    def test_rejects_reversed_times(self):
        data = request_data(); data['frames'].reverse()
        self.assertRaises(ValueError, detection.validate_detection_input, data)
    def test_accepts_no_instrument_as_success_not_upload_rejection(self):
        with patch.object(detection.urllib.request, 'urlopen', return_value=api_result(classification('none'))):
            result = detection.detect_instrument(request_data())
        self.assertEqual(result['status'], 'complete'); self.assertEqual(result['violinPresent'], 'no')
    def test_retains_ambiguous_instrument(self):
        result = detection.validate_detection_result(classification('uncertain'), [1, 2, 3])
        self.assertEqual(result['violinPresent'], 'uncertain')
    def test_cello_or_guitar_is_not_a_violin(self):
        for instrument in ['cello', 'guitar', 'viola']:
            result = detection.validate_detection_result(classification(instrument), [1, 2, 3])
            self.assertEqual(result['violinPresent'], 'no')
    def test_rejects_conflicting_classification(self):
        result = classification('guitar'); result['violinPresent'] = 'yes'
        self.assertRaises(ValueError, detection.validate_detection_result, result, [1, 2, 3])
    def test_empty_scene_can_report_absence_without_object_timestamps(self):
        result = classification()
        result.update(violinPresent='no', instrument='none', visuallyBowing='no')
        result['evidence'] = {'violinTimestamps': [], 'bowingTimestamps': []}
        checked = detection.validate_detection_result(result, [1, 2, 3])
        self.assertEqual(checked['violinPresent'], 'no')
        self.assertEqual(checked['evidence']['violinTimestamps'], [])

    def test_definite_detection_requires_evidence(self):
        result = classification(); result['evidence']['violinTimestamps'] = []
        self.assertRaises(ValueError, detection.validate_detection_result, result, [1, 2, 3])
    def test_motion_requires_two_distinct_moments(self):
        result = classification(); result['evidence']['bowingTimestamps'] = [1]
        self.assertRaises(ValueError, detection.validate_detection_result, result, [1, 2, 3])
    def test_invented_or_boolean_evidence_rejected(self):
        for stamp in [99, True]:
            result = classification(); result['evidence']['violinTimestamps'] = [stamp]
            self.assertRaises(ValueError, detection.validate_detection_result, result, [1, 2, 3])
    def test_unknown_fields_cannot_claim_sound_or_grade(self):
        result = classification(); result['audioConfirmed'] = True
        self.assertRaises(ValueError, detection.validate_detection_result, result, [1, 2, 3])
    def test_filename_not_sent_as_evidence_and_key_not_returned(self):
        data = request_data(); data['label'] = 'this-is-definitely-a-violin.mp4'
        with patch.object(detection.urllib.request, 'urlopen', return_value=api_result()) as call:
            result = detection.detect_instrument(data)
        sent = json.loads(call.call_args.args[0].data)
        self.assertNotIn(data['label'], json.dumps(sent))
        self.assertFalse(sent['store']); self.assertEqual(sent['model'], detection.MODEL)
        self.assertNotIn('test-key', json.dumps(result)); self.assertFalse(result['audioAnalyzed'])
    def test_media_not_persisted_and_success_reused(self):
        with patch.object(detection.urllib.request, 'urlopen', return_value=api_result()) as call:
            first = detection.detect_instrument(request_data()); second = detection.detect_instrument(request_data())
        self.assertEqual(call.call_count, 1); self.assertTrue(second['cached'])
        cached = next((Path(self.temp.name) / 'data/instrument-detection').glob('*.json')).read_text()
        self.assertNotIn('base64', cached); self.assertNotIn('test-key', cached)
        self.assertEqual(first['id'], second['id']); self.assertFalse(first['independentlyValidated'])
    def test_cache_tracks_content_not_filename(self):
        with patch.object(detection.urllib.request, 'urlopen', return_value=api_result()) as call:
            first = detection.detect_instrument(request_data())
            data = request_data(); data['label'] = 'renamed.mov'; second = detection.detect_instrument(data)
        self.assertEqual(call.call_count, 1); self.assertEqual(second['label'], 'renamed.mov')
    def test_missing_key_does_not_fabricate_no_violin(self):
        with patch.object(detection, 'credentials', return_value=''):
            with self.assertRaises(detection.DetectionError) as caught:
                detection.detect_instrument(request_data())
        self.assertEqual(caught.exception.state, 'not-configured'); self.assertEqual(caught.exception.status, 503)
    def test_exhausted_credit_returns_explicit_unavailable(self):
        error = urllib.error.HTTPError('https://api.openai.com', 429, 'Quota', {}, io.BytesIO(b'{"error":{"code":"credit_balance_exhausted","message":"private detail"}}'))
        with patch.object(detection.urllib.request, 'urlopen', side_effect=error):
            with self.assertRaises(detection.DetectionError) as caught:
                detection.detect_instrument(request_data())
        self.assertEqual(caught.exception.code, 'credit-unavailable'); self.assertFalse(caught.exception.retryable)
        self.assertNotIn('private detail', str(caught.exception)); self.assertIn('Motion analysis still works', str(caught.exception))
    def test_provider_timeout_and_refusal_return_unavailable(self):
        with patch.object(detection.urllib.request, 'urlopen', side_effect=urllib.error.URLError('offline')):
            with self.assertRaises(detection.DetectionError) as caught: detection.detect_instrument(request_data())
        self.assertEqual(caught.exception.status, 504)
        with patch.object(detection.urllib.request, 'urlopen', return_value=Response('{"status":"incomplete"}')):
            with self.assertRaises(detection.DetectionError) as caught: detection.detect_instrument(request_data())
        self.assertEqual(caught.exception.code, 'incomplete-result')
    def test_huge_timestamp_fails_validation_without_server_error(self):
        data = request_data(); data['frames'][0]['time'] = 10 ** 1000
        self.assertRaises(ValueError, detection.validate_detection_input, data)
    def test_busy_state_is_retryable(self):
        with patch.object(detection, 'LOCK') as lock:
            lock.acquire.return_value = False
            with self.assertRaises(detection.DetectionError) as caught: detection.detect_instrument(request_data())
        self.assertEqual(caught.exception.state, 'busy'); self.assertTrue(caught.exception.retryable)
    def test_cache_failure_does_not_discard_valid_classification(self):
        with patch.object(detection.urllib.request, 'urlopen', return_value=api_result()), patch.object(detection.Path, 'mkdir', side_effect=OSError('disk full')):
            result = detection.detect_instrument(request_data())
        self.assertEqual(result['status'], 'complete')
    def test_provider_bad_evidence_not_published(self):
        result = classification(); result['evidence']['bowingTimestamps'] = [300]
        with patch.object(detection.urllib.request, 'urlopen', return_value=api_result(result)):
            with self.assertRaises(detection.DetectionError) as caught: detection.detect_instrument(request_data())
        self.assertEqual(caught.exception.code, 'invalid-result')
        self.assertFalse((Path(self.temp.name) / 'data/instrument-detection').exists())

if __name__ == '__main__': unittest.main()
