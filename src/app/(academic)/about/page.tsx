import Image from "next/image";
import Link from "next/link";
import { AcademicPage } from "@/components/academic-page";
import styles from "@/components/academic-page.module.css";
import { loadContent } from "@/data/load-content";
import { site, sitePath } from "@/data/site";
import { PixelArrow } from "@/components/pixel-link";
import { LabEmail } from "@/components/site-shell";
import { publicMetadata } from "@/data/seo";

export function generateMetadata() { return publicMetadata("/about/"); }

export default async function AboutPage() {
  const { about, researchAreas, people } = await loadContent();
  const hasResearch = researchAreas.length > 0;
  return (
    <AcademicPage accent="About" title="About iVector Lab">
      <section className={styles.identity} aria-label="Lab identity">
        {about.introduction && <p data-about-introduction>{about.introduction}</p>}
        <dl className={styles.affiliation}>
          <dt>Affiliation and location</dt>
          <dd>{about.introduction ? "NDHU CSIE" : `${site.department}, ${site.university}`} · {site.location}</dd>
        </dl>
        <p className={styles.affiliation}><LabEmail /></p>
      </section>
      {(about.vision || about.mission) && (
        <section>
          <h2>Vision and mission</h2>
          {about.vision && <p>{about.vision}</p>}
          {about.mission && <p>{about.mission}</p>}
        </section>
      )}
      {about.philosophy && <section><h2>Research philosophy</h2><p>{about.philosophy}</p></section>}
      {about.environmentPhoto && (
        <section>
          <h2>Our environment</h2>
          <Image {...about.environmentPhoto} src={sitePath(about.environmentPhoto.src)} alt={about.environmentPhoto.alt} unoptimized />
        </section>
      )}
      {(hasResearch || people.length > 0) && <div className={styles.actions} data-about-actions>
        {hasResearch && <Link className="button" href="/research/">Explore Research <span className={styles.arrow}><PixelArrow /></span></Link>}
        {people.length > 0 && <Link className={hasResearch ? "button button-secondary" : "button"} href="/people/">Meet the lab <span className={styles.arrow}><PixelArrow /></span></Link>}
      </div>}
    </AcademicPage>
  );
}
