# Motion-analysis architecture

```mermaid
flowchart LR
  A[Local video file] --> B[Browser decoder]
  B --> C[MediaPipe landmarks]
  B --> D[Grayscale frame pairs]
  C --> E[Normalized motion analysis]
  D --> F[Lucas–Kanade cross-check]
  E --> G[Timeline and relative hand path]
  F --> G
  G --> H[Validated HTTP report]
  H --> I[(SQLite)]
  I --> J[JSON download or deletion]
  B --> K[Bounded still snapshots]
  K --> L[Server-side instrument classifier]
  L --> M[Violin / no violin / uncertain]
  M --> G
```

The instrument result labels observations; it never gates uploading, playback or general motion analysis. Classification failures remain unknown. Model quality gates control whether measurements are supported, not whether a user may upload their clip.

All motion is tied to decoded timestamps and the current video source identity. Missing evidence breaks trajectories and speed calculations. A separate decoder prevents analysis sampling from moving the user's inspection frame. Live inference uses IMAGE mode to support arbitrary seeks.

The fixed analysis window bounds browser work without rejecting long files. Large inputs are referenced through browser object URLs rather than copied to the server or read into one huge JavaScript buffer. Snapshot preparation caps the long edge and reduces encoding size automatically. API credentials are server-only; images are absent from persisted reports.

A public production deployment still needs authentication, user-separated records, durable hosting, request budgets and a configured secret. The current loopback service is suitable for local demonstration and review.
