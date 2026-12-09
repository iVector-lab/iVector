import { DirectoryFilters } from "@/components/directory-filters";
import { RelatedRecords } from "@/components/related-records";
import { newestPublications, publicationMembers, recordAnchor } from "@/data/records";
import { publicMetadata } from "@/data/seo";
import { AcademicPage, EmptyDirectory, ResourceLinks } from "@/components/academic-page";
import styles from "@/components/academic-page.module.css";
import { loadContent } from "@/data/load-content";

export function generateMetadata() { return publicMetadata("/publications/"); }

export default async function PublicationsPage() {
  const content = await loadContent();
  const { publications, people } = content;
  return (
    <AcademicPage accent="Publications" title="Publications">
      <DirectoryFilters records={publications.map(record => ({
        id: record.id, year: record.year, memberIds: publicationMembers(people, record).map(person => person.id),
      }))} facets={["year", "member"]} members={people.map(({ id, name }) => ({ id, name }))}>
      {publications.length ? (
          <ul className={`${styles.rows} ${styles.citations}`}>
          {newestPublications(publications)
            .map(({ id, title, authors, venue, year, paper }) => (
              <li key={id} id={recordAnchor(id)} className={styles.recordRow} data-record tabIndex={-1}>
                <time className={styles.meta} dateTime={String(year)}>{year}</time>
                <div className={`${styles.citation} ${styles.recordBody}`}>
                  <h2 className={styles.publicationTitle}>{title}</h2>
                  <p>{authors.join(", ")}</p>
                  <p><cite>{venue}</cite></p>
                  {paper && <ResourceLinks links={[paper]} />}
                  <RelatedRecords content={content} id={id} />
                </div>
              </li>
            ))}
        </ul>
      ) : <EmptyDirectory message="No publications listed." hasMembers={content.people.length > 0} />}
      </DirectoryFilters>
    </AcademicPage>
  );
}
