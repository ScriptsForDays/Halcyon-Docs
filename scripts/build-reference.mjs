// Writes the pages that are generated from the library instead of typed:
//
//   reference.html   every control and every option, from halcyon.api.json
//   changelog.html   every release, from the library's CHANGELOG.md, with how
//                    many changes of each kind it holds
//   llms.txt, llms-full.txt   the files an AI assistant reads, served from
//                             the site itself
//
// Run scripts/sync-library.mjs first: it fetches what this reads into
// play/lib. The shell of each page (head, top bar, footer) is taken from
// docs.html, so the three pages cannot drift apart.

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const LIB = join(ROOT, "play", "lib");
const read = (path) => readFileSync(path, "utf8").replace(/\r\n/g, "\n");

const api = JSON.parse(read(join(LIB, "halcyon.api.json")));
const shell = read(join(ROOT, "docs.html"));

const escape = (text) => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
// Markdown as the changelog and the descriptions use it: `code` and **bold**.
const inline = (text) => escape(text).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
const slug = (text) => String(text).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// The part of docs.html above its two columns, with this page's title,
// description and current-page marker.
function head(title, description, file) {
	const top = shell.slice(0, shell.indexOf('<div class="wrap docs">'));
	return top
		.replace(/<title>[^<]*<\/title>/, `<title>${escape(title)} · Halcyon</title>`)
		.replace(/(<meta name="description" content=")[^"]*(">)/, `$1${escape(description)}$2`)
		.replace(' aria-current="page"', "")
		.replace(`href="${file}"`, `href="${file}" aria-current="page"`);
}
const foot = shell.slice(shell.indexOf('<footer class="footer">'));

function page({ title, description, file, toc, body }) {
	const groups = toc
		.map(([heading, links]) => [`<li class="toc__group">${escape(heading)}</li>`, ...links.map(([id, label]) => `<li><a href="#${id}">${escape(label)}</a></li>`)].join("\n\t\t\t\t"))
		.join("\n\t\t\t\t");
	return `${head(title, description, file)}<div class="wrap docs">
		<aside class="toc" aria-label="On this page">
			<button class="toc__toggle" type="button" aria-expanded="false" aria-controls="toc-list">On this page <svg aria-hidden="true"><use href="#i-chevron"/></svg></button>
			<ul class="toc__list" id="toc-list">
				${groups}
			</ul>
		</aside>

		<main class="prose" id="main">
${body}

			${foot}`;
}

function optionTable(options) {
	if (options.length === 0) {
		return "<p>No options of its own.</p>";
	}
	const rows = options.map((option) => {
		const words = option.values ? ` One of ${option.values.map((word) => `<code>${escape(word)}</code>`).join(", ")}.` : "";
		const fallback = option.default === undefined ? "" : `<code>${escape(option.default)}</code>`;
		return `<tr><td><code>${escape(option.name)}</code><span class="type">${escape(option.type)}</span></td><td>${fallback}</td><td>${inline(option.doc)}${words}</td></tr>`;
	});
	return `<div class="table table--options"><table>
					<thead><tr><th>Option and type</th><th>Default</th><th>What it does</th></tr></thead>
					<tbody>
						${rows.join("\n\t\t\t\t\t\t")}
					</tbody>
				</table></div>`;
}

function section(id, title, lead, inner) {
	return `			<section id="${id}" aria-labelledby="${id}-h">
				<h2 id="${id}-h"><a class="heading-link" href="#${id}">${escape(title)}</a></h2>
				${lead}
				${inner}
			</section>`;
}

// reference.html ---------------------------------------------------------------

const PARTS = [
	["window", "CreateWindow", "<code>Halcyon:CreateWindow(options)</code>."],
	["tab", "Tab", "<code>Window:Tab(options)</code>."],
	["section", "Section", "<code>Tab:Section(options)</code>."],
	["shared", "Every control", "These go on any control, next to its own options."],
];
const FEATURES = [
	["home", "Home", "<code>Window:Home(options)</code>. Every block takes <code>false</code> to leave it out."],
	["notify", "Notify", "<code>Window:Notify(options)</code> and <code>Halcyon:Notify(options)</code>."],
	["dialog", "Dialog", "<code>Window:Dialog(options)</code>."],
	["tabNotice", "Tab notice", "<code>Tab:Notice(options)</code>: a callout above the tab's sections."],
	["keySystem", "Key system", "<code>KeySystem = { ... }</code> on CreateWindow."],
	["settingsTab", "Settings tab", "<code>Window:SettingsTab(options)</code>."],
	["configSection", "Config block", "<code>Window:ConfigSection(tabOrSection, options)</code>."],
	["personalise", "Personalise section", "<code>Window:PersonaliseSection(tab, options)</code>."],
	["changelog", "What's new card", "<code>Window:Changelog(options)</code>."],
	["about", "About", "<code>Window:About(tab, options)</code>."],
	["watermark", "Watermark", "<code>Window:Watermark(options)</code>."],
	["keybindList", "Keybind list", "<code>Window:KeybindList(options)</code>."],
	["quickBar", "Quick bar", "<code>Window:QuickBar(options)</code>."],
];

const list = (names) => names.map((name) => `<code>${escape(name)}</code>`).join(", ");
const referenceBody = [
	`			<h1>Reference</h1>
			<p class="lede">Every option in Halcyon ${escape(api.version)}: ${api.elements.length} controls, ${api.themes.length} themes, ${api.presets.length} presets. This page is generated from the library's own option list, so it cannot fall behind the code.</p>`,
	...PARTS.map(([key, title, lead]) => section(slug(title), title, `<p>${lead}</p>`, optionTable(api.tables[key]))),
	...api.elements.map((element) => {
		const facts = [`Value: <code>${escape(element.value)}</code>.`];
		if (element.untitled) {
			facts.push("Needs no <code>Title</code>.");
		}
		if (element.looks.length > 0) {
			facts.push(`Looks, picked with <code>Style</code>: ${list(element.looks)}.`);
		}
		const lead = `<p>${inline(element.summary)}${element.notFor ? ` <span class="not-for">Not for: ${inline(element.notFor)}</span>` : ""}</p>\n\t\t\t\t<p class="facts">${facts.join(" ")}</p>`;
		return section(slug(element.kind), element.kind, lead, optionTable(element.options));
	}),
	...FEATURES.map(([key, title, lead]) => section(slug(title), title, `<p>${lead}</p>`, optionTable(api.tables[key]))),
	section(
		"looks",
		"Looks, themes, presets",
		"<p>A window picks one look per kind with <code>Styles = { Kind = \"Name\" }</code>; a control picks its own with <code>Style</code>. The first name in each row is the default.</p>",
		`<div class="table"><table>
					<thead><tr><th>Kind</th><th>Looks</th></tr></thead>
					<tbody>
						${Object.keys(api.looks).map((kind) => `<tr><td><code>${escape(kind)}</code></td><td>${list(api.looks[kind])}</td></tr>`).join("\n\t\t\t\t\t\t")}
					</tbody>
				</table></div>
				<p>Themes: ${list(api.themes)}.</p>
				<p>Presets: ${list(api.presets)}.</p>
				<p>Switches, for <code>Window:Set</code> and <code>Window:Get</code>: ${list(api.switches)}.</p>`,
	),
].join("\n\n");

writeFileSync(
	join(ROOT, "reference.html"),
	page({
		title: "Reference",
		description: `Every Halcyon option with its type, default and allowed words: ${api.elements.length} controls, the window, tabs, sections, the key system and the rest.`,
		file: "reference.html",
		toc: [
			["Structure", PARTS.map(([, title]) => [slug(title), title])],
			["Controls", api.elements.map((element) => [slug(element.kind), element.kind])],
			["Hub features", FEATURES.map(([, title]) => [slug(title), title])],
			["Lists", [["looks", "Looks, themes, presets"]]],
		],
		body: referenceBody,
	}),
);

// changelog.html ---------------------------------------------------------------

// Releases from CHANGELOG.md: "## version", optional "### Kind" headings, and
// bullets, where an indented bullet belongs to the one above it.
function releases(markdown) {
	const found = [];
	let release = null;
	let kind = null;
	for (const line of markdown.split("\n")) {
		const version = /^## (.+)$/.exec(line);
		const heading = /^### (.+)$/.exec(line);
		if (version) {
			release = { version: version[1], groups: [], intro: [] };
			kind = null;
			found.push(release);
		} else if (!release) {
			continue;
		} else if (heading) {
			kind = { kind: heading[1], items: [] };
			release.groups.push(kind);
		} else if (/^- /.test(line)) {
			if (!kind) {
				kind = { kind: null, items: [] };
				release.groups.push(kind);
			}
			kind.items.push({ text: line.slice(2), sub: [] });
		} else if (/^\s+- /.test(line) && kind && kind.items.length > 0) {
			kind.items[kind.items.length - 1].sub.push(line.replace(/^\s+- /, ""));
		} else if (line.trim() !== "" && release.groups.length === 0) {
			release.intro.push(line);
		}
	}
	return found;
}

const history = releases(read(join(LIB, "CHANGELOG.md")));
const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;
const changelogBody = [
	`			<h1>Changelog</h1>
			<p class="lede">What changed in each version of Halcyon, newest first, taken from the library's own changelog.</p>`,
	...history.map((release) => {
		const id = `v${slug(release.version)}`;
		const kinds = release.groups.filter((group) => group.kind);
		const total = release.groups.reduce((sum, group) => sum + group.items.length, 0);
		// "9 new · 11 improved · 5 fixed" where the release sorts its changes by
		// kind, otherwise how many there are.
		const counts = kinds.length > 0 ? kinds.map((group) => `<span><b>${group.items.length}</b> ${escape(group.kind.toLowerCase())}</span>`).join("") : `<span><b>${total}</b> ${total === 1 ? "change" : "changes"}</span>`;
		const groups = release.groups
			.map((group) => {
				const items = group.items.map((item) => `<li>${inline(item.text)}${item.sub.length > 0 ? `<ul>${item.sub.map((sub) => `<li>${inline(sub)}</li>`).join("")}</ul>` : ""}</li>`).join("\n\t\t\t\t\t");
				const title = group.kind ? `<h3>${escape(group.kind)} <span class="count">${group.items.length}</span></h3>\n\t\t\t\t` : "";
				return `${title}<ul>\n\t\t\t\t\t${items}\n\t\t\t\t</ul>`;
			})
			.join("\n\t\t\t\t");
		const intro = release.intro.map((line) => `<p>${inline(line)}</p>`).join("");
		return section(id, release.version, `<p class="release-counts" aria-label="${escape(plural(total, "change"))}">${counts}</p>${intro}`, groups);
	}),
].join("\n\n");

writeFileSync(
	join(ROOT, "changelog.html"),
	page({
		title: "Changelog",
		description: "What changed in each version of the Halcyon UI library for Roblox script hubs, with how many changes each release holds.",
		file: "changelog.html",
		toc: [["Versions", history.map((release) => [`v${slug(release.version)}`, release.version])]],
		body: changelogBody,
	}),
);

// The files an AI assistant reads -------------------------------------------------

writeFileSync(join(ROOT, "llms.txt"), read(join(LIB, "llms.txt")));
writeFileSync(join(ROOT, "llms-full.txt"), read(join(LIB, "LLM.txt")));

console.log(`reference.html: ${api.elements.length} controls · changelog.html: ${history.length} releases · llms.txt, llms-full.txt`);
