# VioDat access and evaluation

Status: public folder listings inspected; no dataset footage or pose files downloaded, no evaluation run, no license agreement accepted, and no request sent.

The user describes Bowline as a personal passion project with potential commercial use. The authors' published terms describe noncommercial/research use only and prohibit redistribution. Commercial permission needs clarification directly with the authors.

Sources checked December 21, 2026:
- Access instructions: https://www.snehesh.com/viodat/
- Author project page linking the dataset: https://sj-yoo.info/viopose/
- Linked folder: https://drive.google.com/drive/folders/1NYZvg8dX0EfFtO4r7JFESQngh2dkCrdH
- Video folder: https://drive.google.com/drive/folders/1UhIzYjkttI-Zxlz-zzNCl24fW-M-qoCG

The linked folder exposes `kp_2d`, `kp_3d`, and `video` directories. The video listing includes MP4 filenames such as `P04C02T17.mp4`. No claim is made about exercise labels or ground-truth formats without inspecting the files. The access/license links on the access page returned the same page during inspection, rather than a usable request form. The GitHub software MIT license should not be assumed to grant dataset rights.

## Prepared request — not sent

To: snehesh@umd.edu, yoosj@umd.edu

Subject: VioDat access and licensing for Bowline

Hello,

I am building Bowline, currently a personal passion project for exploring violin bowing-arm motion in locally processed videos. It may become a commercial product in the future. I am requesting the current dataset access form and applicable license agreement.

My initial goal is to evaluate a pretrained MediaPipe Pose Landmarker by comparing anatomical right shoulder, elbow, and wrist predictions against available reference data. I would like to begin with a small set of video clips and synchronized reference poses, with camera calibration and joint definitions if available.

Could you clarify whether this initial personal evaluation is permitted, and what separate permission would be required for commercial development, trained models, derived landmark data, published evaluation results, and public demonstration clips? I would not redistribute raw dataset files without permission.

Please let me know what personal/affiliation information is needed to apply and whether a small evaluation sample is available.

Thank you.

## Evaluation after access is authorized

1. Inspect file formats, documentation, camera calibration, joint names, and video/reference synchronization.
2. Select a short unobstructed clip and one more difficult clip. Determine the actual exercises from footage/documentation.
3. Run the app's exact pinned MediaPipe Lite model on decoded frames and retain timestamps and missing detections.
4. Match anatomical joints and map coordinates into the same camera image. Do not directly compare normalized 2D image points with 3D motion-capture coordinates.
5. Overlay predictions and reference positions, review paused seeks and resize alignment, then measure detection coverage and image-space pixel error where reference points are valid. Report visibility, occlusion, and excluded frames.
6. Save real results with clip IDs, model version, and evaluation settings. Keep footage and restricted derived data private according to the agreed terms. No training is implied by evaluation.
