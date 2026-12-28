import { safeUrl } from "./page.js";
import { textOn } from "./theme.js";

const escape = (text) => String(text ?? "").replace(/[&<>"']/g, (mark) => `&#${mark.charCodeAt(0)};`);

export const layouts = ["side", "centre", "card"];

/** One stylesheet for the copied HTML and the React component. It uses the site's own typeface. */
export const sectionCss = `.pv{container-type:inline-size;overflow:hidden;background:var(--pv-ground);color:var(--pv-ink)}
.pv *{box-sizing:border-box;margin:0}
.pv-in{display:grid;gap:clamp(28px,5cqi,64px);align-items:center;max-width:1240px;margin-inline:auto;padding:clamp(44px,8cqi,104px) clamp(20px,5cqi,64px)}
.pv h2{max-width:14ch;font-size:clamp(2.1rem,6.2cqi,4.6rem);font-weight:800;line-height:1.02;letter-spacing:-.025em;overflow-wrap:break-word;text-wrap:balance}
.pv-line{max-width:42ch;margin-top:18px;font-size:clamp(1.05rem,1.7cqi,1.3rem);line-height:1.5;text-wrap:pretty}
.pv ul{display:grid;gap:10px;max-width:46ch;margin-top:26px;padding:0;list-style:none}
.pv li{padding-top:10px;border-top:1px solid color-mix(in srgb,currentColor 35%,transparent);line-height:1.45}
.pv-go{display:flex;flex-wrap:wrap;gap:12px;margin-top:30px}
.pv-go a{display:inline-flex;align-items:center;min-height:50px;padding:0 22px;border:2px solid currentColor;border-radius:8px;color:inherit;font-weight:700;text-decoration:none}
.pv-go a:first-child{border-color:var(--pv-ink);background:var(--pv-ink);color:var(--pv-ground)}
.pv-go a:hover{text-decoration:underline;text-underline-offset:.2em}
.pv-go a:focus-visible{outline:3px solid var(--pv-ink);outline-offset:3px}
.pv-shot{display:block;width:100%;height:auto}
@container (min-width:760px){.pv-side .pv-in{grid-template-columns:5fr 7fr}.pv-side .pv-in:not(:has(.pv-shot)){grid-template-columns:1fr}}
.pv-centre .pv-in{justify-items:center;padding-bottom:0;text-align:center}
.pv-centre .pv-in:not(:has(.pv-shot)){padding-bottom:clamp(44px,8cqi,104px)}
.pv-centre .pv-line,.pv-centre ul{margin-inline:auto}.pv-centre .pv-go{justify-content:center}
.pv-centre .pv-shot{width:min(100%,900px);margin-bottom:-9cqi}
.pv-card{max-width:760px;border-radius:20px}
.pv-card .pv-in{gap:24px;padding:clamp(24px,6cqi,44px)}
.pv-card h2{font-size:clamp(1.6rem,6cqi,2.4rem)}.pv-card .pv-line{margin-top:10px;font-size:1.05rem}.pv-card ul{display:none}.pv-card .pv-go{margin-top:20px}
.pv-card .pv-shot{order:-1}
@container (min-width:560px){.pv-card .pv-in{grid-template-columns:1fr 1.05fr}.pv-card .pv-shot{order:0}}
`;

const colours = ({ look, accent }) => ({ colour: [accent, textOn(accent)], light: ["#f1f3f4", "#16181a"], dark: ["#0f1113", "#f3f5f6"] })[look];

/** What a section shows, whichever way it is written out. */
export const sectionProps = (project, image, layout) => {
  const [ground, ink] = colours(project);
  return {
    title: project.title,
    tagline: project.tagline,
    points: project.highlights.slice(0, 4),
    links: project.links.map(({ url, label }) => ({ url: safeUrl(url), label })).filter(({ url }) => url).slice(0, 2),
    image,
    layout,
    ground,
    ink,
  };
};

/** The section as HTML to paste into any page. */
export function sectionHtml({ title, tagline, points, links, image, layout, ground, ink }) {
  return `<style>
${sectionCss}</style>

<section class="pv pv-${layout}" style="--pv-ground: ${ground}; --pv-ink: ${ink}">
  <div class="pv-in">
    <div>
      <h2>${escape(title)}</h2>
${[
    tagline && `      <p class="pv-line">${escape(tagline)}</p>`,
    points.length && `      <ul>\n${points.map((point) => `        <li>${escape(point)}</li>`).join("\n")}\n      </ul>`,
    links.length && `      <div class="pv-go">\n${links.map(({ url, label }) => `        <a href="${escape(url)}">${escape(label)}</a>`).join("\n")}\n      </div>`,
  ].filter(Boolean).join("\n")}
    </div>${image ? `\n    <img class="pv-shot" src="${escape(image.src)}" width="${image.width}" height="${image.height}" alt="${escape(image.alt)}">` : ""}
  </div>
</section>
`;
}

/** The lines that use the React component for this project. */
export function sectionReact({ title, tagline, points, links, image, layout, ground, ink }) {
  const props = { title, tagline, points: points.length ? points : "", links: links.length ? links : "", image, layout, ground, ink };
  const lines = Object.entries(props).filter(([, value]) => value).map(([name, value]) => `  ${name}={${JSON.stringify(value)}}`);
  return `import { ProjectSection } from "@/components/project-section";\n\n<ProjectSection\n${lines.join("\n")}\n/>\n`;
}

/** The React component itself, which "npm run registry" writes to the r folder. */
export const componentSource = `import type { CSSProperties } from "react";

export type ProjectSectionProps = {
  title: string;
  tagline?: string;
  /** Up to four short lines. */
  points?: string[];
  links?: { url: string; label: string }[];
  image?: { src: string; width: number; height: number; alt?: string };
  /** Text beside the picture, text above it, or a small card. */
  layout?: "side" | "centre" | "card";
  /** Background and text colours. */
  ground?: string;
  ink?: string;
};

const css = ${JSON.stringify(sectionCss)};

/** A project shown as a section. Made with Project Previewer. MIT licence. */
export function ProjectSection({
  title,
  tagline,
  points = [],
  links = [],
  image,
  layout = "side",
  ground = "#0f1113",
  ink = "#f3f5f6",
}: ProjectSectionProps) {
  return (
    <section
      className={\`pv pv-\${layout}\`}
      style={{ "--pv-ground": ground, "--pv-ink": ink } as CSSProperties}
    >
      <style>{css}</style>
      <div className="pv-in">
        <div>
          <h2>{title}</h2>
          {tagline && <p className="pv-line">{tagline}</p>}
          {points.length > 0 && (
            <ul>
              {points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          )}
          {links.length > 0 && (
            <div className="pv-go">
              {links.map(({ url, label }) => (
                <a key={url} href={url}>
                  {label}
                </a>
              ))}
            </div>
          )}
        </div>
        {image && (
          <img
            className="pv-shot"
            src={image.src}
            width={image.width}
            height={image.height}
            alt={image.alt ?? ""}
          />
        )}
      </div>
    </section>
  );
}
`;

/** The same component in the form the shadcn command installs. */
export const registryItem = {
  $schema: "https://ui.shadcn.com/schema/registry-item.json",
  name: "project-section",
  type: "registry:component",
  title: "Project section",
  description: "Shows a project as a section: name, description, links and a picture, in three layouts.",
  files: [{ path: "components/project-section.tsx", type: "registry:component", content: componentSource }],
};
