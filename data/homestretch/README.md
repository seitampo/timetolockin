---
pretty_name: Homestretch knee rehab reps (PT-labelled)
license: cc-by-4.0
language:
- en
task_categories:
- tabular-classification
tags:
- physical-therapy
- rehabilitation
- knee-replacement
- pose-estimation
- exercise
- time-series
size_categories:
- n<1K
configs:
- config_name: reps
  default: true
  data_files: data/reps.csv
- config_name: curves
  data_files: data/curves.csv
- config_name: clips
  data_files: data/clips.csv
---

# Homestretch knee rehab reps

140 repetitions of 10 home exercises for knee replacement recovery, each labelled by a physical
therapist as correct or wrong. It is the data behind the rep grader in
[CoRehab (Homestretch)](https://github.com/KritAGus/CoRehab), a course project at Carnegie Mellon University
(Special Topics: Designing and Prototyping AI Systems, Fall 2026). The trained model is at
[shanexf/homestretch-rep-grader](https://huggingface.co/shanexf/homestretch-rep-grader).

There is no video and there are no body-point tracks here. Each rep is a row of numbers measured by
the app's tracker (MediaPipe Pose in the browser), plus a 101-point curve of the exercise's main signal.
The raw recordings are in a separate
[Google Drive folder](https://drive.google.com/drive/folders/1VyzTOg_E8ZU2nt6iRpuit5CJUFYvkRa6).

## How it was collected

- One session on 20 November 2026. Two team members did all ten exercises while a physical therapist
  watched and judged each rep. They are healthy adults, not patients, and appear as `P-anon-01` and `P-anon-02`.
- Recorded with the front cameras of a tablet, a laptop and a phone. About 15 minutes of footage was cut
  into 14 clips; setup and off-camera moments were removed.
- The PT approved 136 reps and marked 4 as wrong: 2 standing knee bends where the trunk leans, and
  2 side-lying leg lifts that go too high.

| Exercise | View | Main signal | Reps | People | PT: wrong |
|---|---|---|---|---|---|
| glute_bridge | side | shoulder-hip-knee angle (°) | 12 | 1 | 0 |
| heel_slide | side | knee bend (°) | 18 | 2 | 0 |
| mini_squat | side | knee bend (°) | 11 | 1 | 0 |
| seated_knee_extension | side | knee angle (°) | 21 | 2 | 0 |
| side_lying_abduction | front | leg lift (°) | 10 | 1 | 2 |
| sit_to_stand | side | knee angle (°) | 11 | 1 | 0 |
| sitting_knee_bend | side | knee bend (°) | 12 | 1 | 0 |
| standing_knee_bend | side | knee bend (°) | 12 | 1 | 2 |
| step_up | side | foot height on the step (shank lengths) | 21 | 1 | 0 |
| straight_leg_raise | side | leg lift (°) | 12 | 1 | 0 |

## Files

| Path | What it is |
|---|---|
| `data/reps.csv` | One row per rep, all exercises (140 rows). Measures an exercise does not have are empty. |
| `data/curves.csv` | The rep's main signal resampled to 101 points (`p0` to `p100`), one row per rep. |
| `data/clips.csv` | The 14 clips: exercise, camera view, cut times, rep count, the PT's flags, notes. |
| `reference/<exercise>/` | The same reps per exercise, exactly as the training code reads them, plus the reference ranges (`_profile.json`) and a plot of the PT-approved movement. |
| `augmented/<exercise>_train.csv` | The exact examples the model was trained on (4,352 rows in total). See below. |
| `limits.json` | The team's form limits per exercise, used to make the wrong examples. |

### Columns in `data/reps.csv`

- `clip`, `exercise`, `view`, `person`, `rep`: where the rep comes from.
- `pt_label`: `correct`, `wrong: too high` or `wrong: trunk leans`. `app_flags`: the errors the app's rules flagged.
- `start_video_s`, `end_video_s`: the rep's place in the clip. `duration_s`, `rise_s`, `return_s`: seconds for the whole rep, the way up and the way back.
- `peak`, `excursion`: the main signal at the top of the rep, and how far it moved from the resting level.
- The rest are form measures for one or a few exercises, for example `trunk_lean` (°), `hip_lift` and
  `hip_forward` (fraction of thigh length), `pelvis_roll` (°), `hands_on_thighs` (share of the rise),
  `short_of_straight` (° from a straight knee), `knee_bend_top` (° of knee bend at the top of a leg raise).

### The augmented training set

136 good reps from two people are too few to train on, and 4 wrong reps are far too few. The model
therefore trains on:

| `kind` | `label` | Rows | How it is made |
|---|---|---|---|
| `approved` | 0 | 136 | The PT-approved reps. |
| `virtual` | 0 | 2,040 | Each approved rep redone 15 times as another body might do it: tempo, range and posture varied, the curve warped a little, and still inside every limit in `limits.json`. |
| `wrong` | 1 | 2,176 | One per good example, with one of the team's errors put in: a limit broken by 10 to 80 percent, a rushed rep, or far too little movement. |

`m_` columns are the rep's measures. `f_` columns are what the classifier sees: the measures with
times on a log scale, two curve-shape components and the leftover shape error. The PT's 4 wrong reps
are not in these files; they were kept for testing. Retraining from these files gives the published
model exactly (`training/export_training_set.py --check` in the model repo).

Everything in this dataset comes from the team's own session. One setting of the augmentation, how
widely the virtual people are spread in tempo and range, was measured on 27 people in the public
[UCOPhyRehab++](https://doi.org/10.5281/zenodo.17935737) recordings. No UCOPhyRehab++ data is included here.

## Use

```python
from datasets import load_dataset
reps = load_dataset("shanexf/homestretch-knee-rehab-reps", "reps", split="train")
curves = load_dataset("shanexf/homestretch-knee-rehab-reps", "curves", split="train")
```

## Limits

- Two young, healthy people, one PT, one session. Six of the ten exercises were recorded from one person.
- Only four reps were judged wrong, covering two kinds of mistake.
- The wrong training examples are synthetic and built from the team's own limits, so a model trained
  on them mostly re-learns those limits.
- The numbers come from a camera pose model, not motion capture, and carry its errors. One step-up
  clip was tracked with YOLO11 pose, without heel and toe points.
- This is a course prototype. It is not clinical data and must not be used to judge patients.

## Credits

Homestretch team: Lei Xiang, Pakin Kittithanyakorn, Krit Adireksarn, Kanticha Wongnongtaey, Shane Xiong.
The augmentation's tempo and range spread was measured on UCOPhyRehab++ (Aguilar-Ortega et al.,
Scientific Data, 2026, doi:10.1038/s41597-026-07362-5), which is not part of this dataset.

## License

[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). You may share and adapt this dataset,
including commercially, as long as you credit the Homestretch team and link to this page.
See `LICENSE`.
