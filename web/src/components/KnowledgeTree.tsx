import { TOPIC_CATEGORIES, topicDisplayName, type Topic } from "@/lib/core/schemas/taxonomy";
import type { SkillProfile } from "@/lib/core/aggregation";

const ROOT_W = 160;
const ROOT_H = 48;
const CAT_W = 140;
const CAT_H = 44;
const TOPIC_W = 120;
const TOPIC_H = 36;
const TOPIC_GAP = 10;
const CAT_GAP = 48;
const PADDING = 24;
const ROOT_Y = 20;
const CAT_Y = ROOT_Y + ROOT_H + 56;
const TOPIC_Y = CAT_Y + CAT_H + 56;
const LINE_COLOR = "#333333";

interface TopicNodeLayout {
  topic: Topic;
  x: number;
  y: number;
}

interface CategoryNodeLayout {
  name: string;
  x: number;
  y: number;
  topics: TopicNodeLayout[];
}

interface TreeLayout {
  width: number;
  height: number;
  root: { x: number; y: number };
  categories: CategoryNodeLayout[];
}

function computeLayout(): TreeLayout {
  const entries = Object.entries(TOPIC_CATEGORIES);
  let cursorX = PADDING;

  const categories: CategoryNodeLayout[] = entries.map(([name, topics]) => {
    const groupWidth = topics.length * TOPIC_W + (topics.length - 1) * TOPIC_GAP;
    const groupX = cursorX;
    const topicNodes: TopicNodeLayout[] = topics.map((topic, i) => ({
      topic,
      x: groupX + i * (TOPIC_W + TOPIC_GAP),
      y: TOPIC_Y,
    }));
    const catX = groupX + groupWidth / 2 - CAT_W / 2;
    cursorX = groupX + groupWidth + CAT_GAP;
    return { name, x: catX, y: CAT_Y, topics: topicNodes };
  });

  const width = cursorX - CAT_GAP + PADDING;
  const root = { x: width / 2 - ROOT_W / 2, y: ROOT_Y };
  const height = TOPIC_Y + TOPIC_H + PADDING;

  return { width, height, root, categories };
}

function bezierPath(x1: number, y1: number, x2: number, y2: number): string {
  const midY = (y1 + y2) / 2;
  return `M${x1},${y1} C${x1},${midY} ${x2},${midY} ${x2},${y2}`;
}

type NodeStyle = { fill: string; stroke: string; textColor: string; dashed: boolean };

function styleForMastery(mastery: number | null): NodeStyle {
  if (mastery === null) {
    return { fill: "var(--surface)", stroke: "#999999", textColor: "var(--foreground)", dashed: true };
  }
  if (mastery < 0.4) {
    return { fill: "var(--pink)", stroke: "var(--border)", textColor: "#111111", dashed: false };
  }
  if (mastery <= 0.7) {
    return { fill: "var(--gold)", stroke: "var(--border)", textColor: "#111111", dashed: false };
  }
  return { fill: "var(--lime)", stroke: "var(--border)", textColor: "#111111", dashed: false };
}

export function KnowledgeTree({ skillProfile }: { skillProfile: SkillProfile | null }) {
  const masteryByTopic = new Map(
    (skillProfile?.topics ?? []).map((t) => [t.topic, t.raw_mastery_score])
  );
  const layout = computeLayout();
  const rootCenterX = layout.root.x + ROOT_W / 2;
  const rootBottomY = layout.root.y + ROOT_H;

  return (
    <div className="flex flex-col gap-2">
      {/* Desktop / tablet: full 3-level SVG tree, horizontally scrollable. */}
      <div className="card-paper hidden overflow-x-auto rounded-2xl p-4 md:block">
        <svg
          width={layout.width}
          height={layout.height}
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          role="img"
          aria-label="Knowledge tree of DSA topics colored by mastery"
        >
          {layout.categories.map((cat) => (
            <path
              key={`line-root-${cat.name}`}
              d={bezierPath(rootCenterX, rootBottomY, cat.x + CAT_W / 2, cat.y)}
              stroke={LINE_COLOR}
              strokeWidth={2}
              fill="none"
            />
          ))}

          {layout.categories.flatMap((cat) =>
            cat.topics.map((t) => (
              <path
                key={`line-${cat.name}-${t.topic}`}
                d={bezierPath(cat.x + CAT_W / 2, cat.y + CAT_H, t.x + TOPIC_W / 2, t.y)}
                stroke={LINE_COLOR}
                strokeWidth={1.5}
                fill="none"
              />
            ))
          )}

          <g>
            <rect
              x={layout.root.x}
              y={layout.root.y}
              width={ROOT_W}
              height={ROOT_H}
              rx={12}
              style={{ fill: "var(--foreground)" }}
            />
            <text
              x={rootCenterX}
              y={layout.root.y + ROOT_H / 2}
              textAnchor="middle"
              dominantBaseline="middle"
              style={{ fill: "var(--background)", fontWeight: 700, fontSize: 14 }}
            >
              DSA Topics
            </text>
          </g>

          {layout.categories.map((cat) => (
            <g key={`cat-${cat.name}`}>
              <rect
                x={cat.x}
                y={cat.y}
                width={CAT_W}
                height={CAT_H}
                rx={10}
                style={{ fill: "var(--surface)", stroke: "var(--border)", strokeWidth: 2 }}
              />
              <text
                x={cat.x + CAT_W / 2}
                y={cat.y + CAT_H / 2}
                textAnchor="middle"
                dominantBaseline="middle"
                style={{ fill: "var(--foreground)", fontWeight: 700, fontSize: 12 }}
              >
                {cat.name}
              </text>
            </g>
          ))}

          {layout.categories.flatMap((cat) =>
            cat.topics.map((t) => {
              const mastery = masteryByTopic.get(t.topic) ?? null;
              const style = styleForMastery(mastery);
              return (
                <g key={`topic-${t.topic}`}>
                  <rect
                    x={t.x}
                    y={t.y}
                    width={TOPIC_W}
                    height={TOPIC_H}
                    rx={18}
                    style={{
                      fill: style.fill,
                      stroke: style.stroke,
                      strokeWidth: 2,
                      strokeDasharray: style.dashed ? "4 3" : undefined,
                    }}
                  />
                  <text
                    x={t.x + TOPIC_W / 2}
                    y={t.y + TOPIC_H / 2 - (mastery !== null ? 6 : 0)}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    style={{ fill: style.textColor, fontWeight: 700, fontSize: 9 }}
                  >
                    {topicDisplayName(t.topic)}
                  </text>
                  {mastery !== null && (
                    <text
                      x={t.x + TOPIC_W / 2}
                      y={t.y + TOPIC_H / 2 + 9}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      style={{ fill: style.textColor, fontSize: 8, opacity: 0.85 }}
                    >
                      {Math.round(mastery * 100)}%
                    </text>
                  )}
                </g>
              );
            })
          )}
        </svg>
      </div>

      {/* Mobile: category-level nodes only. */}
      <div className="card-paper flex flex-col items-center gap-3 rounded-2xl p-4 md:hidden">
        <span className="pill-mark text-xs">DSA Topics</span>
        <div className="flex w-full flex-col gap-2">
          {Object.keys(TOPIC_CATEGORIES).map((name) => (
            <div
              key={name}
              className="card-paper rounded-xl px-3 py-2 text-center text-sm font-bold"
            >
              {name}
            </div>
          ))}
        </div>
      </div>
      <p className="condensed-label text-xs opacity-70 md:hidden">
        View on desktop for full topic breakdown.
      </p>
    </div>
  );
}
