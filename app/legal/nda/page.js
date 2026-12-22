import fs from 'node:fs/promises';
import path from 'node:path';
import { getI18n } from '../../../lib/i18n/server.js';
import { NDA_DOCUMENT, NDA_VERSION } from '../../../lib/partners/nda.js';
import Panel from '../../components/ui/panel.js';
import Notice from '../../components/ui/notice.js';
import styles from '../../components/legal/legal.module.css';

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: `${t('legal.nda.title')} · CINEMATCH` };
}

/** The full text of the standard mutual NDA (M4 Q4, FR-017; SC-25 *Non-disclosure agreement* link): a draft for VFDA.
 *  No frame: follows SC-42 (X-07), Light v4 tokens and app/components/ui/. */
export default async function NdaPage() {
  const { t } = await getI18n();
  const text = await fs.readFile(path.join(process.cwd(), NDA_DOCUMENT), 'utf8').catch(() => '');
  return (
    <main className={`${styles.page} ${styles.narrow}`}>
      <div className={styles.heading}>
        <h1 className={styles.title}>{t('legal.nda.title')}</h1>
        <Notice tone="warning" role="note">{t('legal.nda.draft', { version: NDA_VERSION })}</Notice>
      </div>
      <Panel padding="large"><pre className={styles.document}>{text}</pre></Panel>
    </main>
  );
}
