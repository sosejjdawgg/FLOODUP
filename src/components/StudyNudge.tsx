// Shown before a full assessment when the player hasn't used the Study Hall recently.

import { LESSONS, type Lesson } from "../content/lessons";
import type { Profile } from "../engine/storage";
import { stageOf } from "../engine/progress";
import { Mascot } from "./Hud";
import { Button } from "./ui";

/** Never-played lessons first, then the lowest-starred one. */
export function suggestedLesson(p: Profile): Lesson {
  return LESSONS.find((l) => p.lessons[l.id] === undefined) ?? [...LESSONS].sort((a, b) => (p.lessons[a.id] ?? 0) - (p.lessons[b.id] ?? 0))[0];
}

export function StudyNudge({ profile, onLesson, onStudyHall, onStart, onClose }: { profile: Profile; onLesson: (id: string) => void; onStudyHall: () => void; onStart: () => void; onClose: () => void }) {
  const lesson = suggestedLesson(profile);
  const never = Object.keys(profile.activity).length === 0 || !Object.values(profile.activity).some((d) => d.words + d.lessons > 0);
  return (
    <div className="modal-scrim" onClick={onClose}>
      <div className="modal nudge pop" onClick={(e) => e.stopPropagation()}>
        <Mascot mood="think" size={96} stage={stageOf(profile.xp)} hue={profile.hue} say="Warm up first?" />
        <h3>{never ? "Try a lesson before your first full test?" : "No Study Hall in a few days"}</h3>
        <p>A quick lesson refreshes the rules the test uses, so your score reflects your reasoning, not unfamiliar puzzle formats. It takes about 3 minutes and earns XP.</p>
        <button className="nudge-lesson" onClick={() => onLesson(lesson.id)}>
          <span className={`lesson-icon g-${lesson.domain}`}>{lesson.icon}</span>
          <span className="nudge-lesson-text">
            <b>{lesson.title}</b>
            <span className="tiny">{lesson.tagline}</span>
          </span>
          <span className="nudge-go">▶</span>
        </button>
        <div className="modal-actions">
          <Button variant="secondary" size="sm" onClick={onStudyHall}>Open Study Hall</Button>
          <Button size="sm" onClick={onStart}>Start test anyway</Button>
        </div>
      </div>
    </div>
  );
}
