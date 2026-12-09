import { DirectoryFilters } from "@/components/directory-filters";
import { RelatedRecords } from "@/components/related-records";
import { recordAnchor } from "@/data/records";
import { publicMetadata } from "@/data/seo";
import { MemberPortrait } from "@/components/member-portrait";
import { AcademicPage, EmptyDirectory, ResourceLinks } from "@/components/academic-page";
import styles from "@/components/academic-page.module.css";
import { loadContent } from "@/data/load-content";
import { memberAlternateName, memberResources } from "@/data/content";
import { memberGroups, memberRole, roleHeadings, studentStatuses } from "@/data/member-roles";
import cards from "./people.module.css";

export function generateMetadata() { return publicMetadata("/people/"); }

export default async function PeoplePage() {
  const content = await loadContent();
  const { people } = content;
  const groups = memberGroups(people);

  return (
    <AcademicPage accent="People" title="People">
      <DirectoryFilters records={people.map(record => ({ id: record.id, role: memberRole(record.role) }))} facets={["role"]} memberCount>
      {groups.length ? groups.map(([role, members]) => (
        <section key={role} data-record-group>
          <h2>{roleHeadings[role]}</h2>
          <ul className={cards.grid} role="list">
            {members.map(person => {
              const { id, name, alternateName, interests, skills, photo, studentId, email, nationality, initials, status } = person;
              const alternate = memberAlternateName(name, alternateName);
              const [mailbox, domain] = email?.split("@") ?? [];
              const uniqueLinks = memberResources(person);
              const professor = role === "Professor";

              return (
                <li key={id} id={recordAnchor(id)} data-record tabIndex={-1} className={professor ? `${cards.card} ${cards.professor}` : cards.card}>
                  <div className={cards.identity}>
                    <MemberPortrait photo={photo} initials={initials || Array.from(name)[0]} className={cards.portrait} />
                    <div className={cards.names}>
                      <h3 dir="auto">{name}</h3>
                      {alternate && <p dir="auto">{alternate}</p>}
                    </div>
                    {(studentId || nationality || status) && <dl className={cards.meta}>
                      {studentId && <div><dt>Student ID</dt><dd>{studentId}</dd></div>}
                      {nationality && <div><dt>Nationality</dt><dd>{nationality}</dd></div>}
                      {status && <div><dt>Status</dt><dd>{studentStatuses[status]}</dd></div>}
                    </dl>}
                  </div>
                  {interests && <div className={cards.details}>
                    <h4>Research interests</h4>
                    <p>{interests}</p>
                  </div>}
                  {!!skills?.length && <div className={cards.details}>
                    <h4>Skills</h4>
                    <ul className={cards.skills} aria-label="Skills" role="list">
                      {[...new Set(skills)].map(skill => <li key={skill}>{skill}</li>)}
                    </ul>
                  </div>}
                  <RelatedRecords content={content} id={id} numbered={professor} profile />
                  {(email || uniqueLinks.length > 0) && (
                    <div className={cards.contacts}>
                      {email && (
                        <a className={styles.email} href={`mailto:${email}`} aria-label={email}>
                          <span>{mailbox}@<wbr />{domain}</span>
                        </a>
                      )}
                      <ResourceLinks links={uniqueLinks} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )) : <EmptyDirectory message="No member profiles listed." hasMembers={false} />}
      </DirectoryFilters>
    </AcademicPage>
  );
}
