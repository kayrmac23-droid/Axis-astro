import Compatibility from '@/components/Compatibility'
import styles from '@/components/Compatibility.module.css'

/** Two people, both entered here. A reader with a chart open has the same thing
 *  as a tab of it, with their own details already in (DossierView). */
export default function SynastryPage() {
  return <main className={styles.page}><Compatibility /></main>
}
