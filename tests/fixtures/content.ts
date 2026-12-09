import { seedEntries, toPublishedSnapshot, type Snapshot } from "../../cms/model.ts";

export function fixtureContent(): Snapshot {
  const seed = toPublishedSnapshot(seedEntries.map(entry => ({
    ...entry, published: entry.draft, publishedOrder: entry.order,
  })), []);
  const emptyCatalog = process.env.IVECTOR_TEST_EMPTY_CATALOG === "1";
  return {
    ...seed,
    about: { ...seed.about, vision: "Fixture vision", mission: "Fixture mission", philosophy: "Fixture approach" },
    researchAreas: emptyCatalog ? [] : [
      { id: "fixture-area", title: "Fixture research", description: "Fixture research description", category: "Methods" },
      { id: "fixture-area-second", title: "Fixture research on comparing interfaces", description: "Fixture research about comparing several versions of an interface under different conditions. The scenario examines how readers find relevant details, follow related records, and return to the directory when they have more questions.", category: "Systems" },
    ],
    projects: emptyCatalog ? [] : [{
      id: "fixture-project", title: "Fixture project", description: "Fixture project description",
      subtitle: "Fixture subtitle", category: "Methods", year: 2026,
      links: [{ label: "Demo", href: "https://work.example.test/" }], relatedIds: ["fixture-area", "fixture-member"],
    }, {
      id: "fixture-project-second", title: "A fixture project with a longer title for narrow screens and neighboring cards", category: "Systems",
      description: "This fixture presents a project with a longer summary and no resource links. The text remains visible in full. A deliberately long term tests wrapping on narrow screens: SupercalifragilisticexpialidociousSupercalifragilisticexpialidocious.",
    }],
    people: [...seed.people.map<Snapshot["people"][number]>(person => person.id === "611521418" ? {
      ...person,
      alternateName: "雙語姓名 · Fixture alternate name with several words",
      interests: "Fixture research in simulation interfaces, including how collaborators inspect and compare results.",
      skills: ["Scientific computing", "Data visualization", "Interface prototyping"],
      links: [{ label: "Professional profile and selected academic work", href: "https://profile.example.test/fixture" }],
    } : person),
      { id: "fixture-member", name: "Fixture member", role: "PhD Student", status: "active", initials: "FM", relatedIds: ["fixture-paper-member"] },
      { id: "fixture-graduate", name: "Fixture graduate", role: "Undergraduate Student", status: "graduated", initials: "FG" }],
    publications: [
      { id: "fixture-paper", title: "Fixture paper", authors: ["Fixture Author", "Second Author"], venue: "Fixture Venue", year: 2025, relatedIds: emptyCatalog ? ["yu-chieh-ho", "fixture-member"] : ["fixture-project", "yu-chieh-ho", "fixture-member"] },
      { id: "fixture-paper-new", title: "Newer fixture paper", authors: ["Fixture Author"], venue: "Fixture Venue", year: 2026, relatedIds: ["yu-chieh-ho", "fixture-member"], paper: { label: "Paper", href: "https://paper.example.test/" } },
      { id: "fixture-paper-old", title: "Earlier fixture paper", authors: ["Fixture Author"], venue: "Fixture Venue", year: 2024, relatedIds: ["yu-chieh-ho"] },
      { id: "fixture-paper-faculty", title: "Faculty fixture paper", authors: ["Fixture Author"], venue: "Fixture Venue", year: 2025, relatedIds: ["yu-chieh-ho"] },
      { id: "fixture-paper-member", title: "Member fixture paper", authors: ["Another Author"], venue: "Fixture Venue", year: 2025 },
    ],
  };
}
