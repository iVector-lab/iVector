import { relatedRecords, type RecordSnapshot } from "@/data/records";
import { sitePath } from "@/data/site";
import styles from "./related-records.module.css";

export function RelatedRecords({ content, id, numbered = false }: { content: RecordSnapshot; id: string; numbered?: boolean }) {
  const groups = relatedRecords(content, id);
  if (!groups.length) return null;
  return <div className={styles.related} data-related-records>{groups.map(({ label, records }) => {
    const List = numbered && records.every(record => record.href) ? "ol" : "ul";
    return <div key={label}>
      <p>{label}</p>
      <List aria-label={List === "ol" ? label : undefined}>
        {records.map(record => <li key={record.id} data-related-member={record.href ? undefined : ""}>
          {record.href ? <a href={sitePath(record.href)}>{record.label}</a> : record.label}
        </li>)}
      </List>
    </div>;
  })}</div>;
}
