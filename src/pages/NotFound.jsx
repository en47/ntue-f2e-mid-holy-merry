// An address the site does not have: a paper note and the way home.
import { useEffect } from 'react';
import styles from './NotFound.module.css';

export default function NotFound() {
  useEffect(() => { document.title = '找不到這一頁 — Holy Merry!'; document.body.className = ''; document.body.dataset.pageReady = 'page'; }, []);
  return (
    <main className={styles.page} id="main">
      <div className={styles.note}>
        <p className={styles.big} lang="en">Oh no!</p>
        <p>這條路上的雪還沒剷開，找不到這一頁。</p>
        <a className="button" href="/">回到首頁</a>
      </div>
    </main>
  );
}
