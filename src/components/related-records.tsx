import { profileRelatedRecords, relatedRecords, type RecordSnapshot } from "@/data/records";
import { sitePath } from "@/data/site";
import styles from "./related-records.module.css";

export function RelatedRecords({ content, id, numbered = false, profile = false }: { content: RecordSnapshot; id: string; numbered?: boolean; profile?: boolean }) {
  const { groups, morePublications } = profile ? profileRelatedRecords(content, id) : { groups: relatedRecords(content, id), morePublications: undefined };
  if (!groups.length) return null;
  return <div className={styles.related} data-related-records>{groups.map(({ kind, label, records }) => {
    const List = numbered && records.every(record => record.href) ? "ol" : "ul";
    return <div key={label}>
      <p>{label}</p>
      <List aria-label={List === "ol" ? label : undefined}>
        {records.map(record => <li key={record.id} data-related-member={record.href ? undefined : ""}>
          {record.href ? <a href={sitePath(record.href)}>{record.label}</a> : record.label}
        </li>)}
      </List>
      {kind === "publications" && morePublications && <a className={styles.more} href={sitePath(morePublications.href)}>{morePublications.label}</a>}
    </div>;
  })}</div>;
}
