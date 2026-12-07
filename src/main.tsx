import ReactDOM from 'react-dom/client';
import App from './App';
import './styles.css';
// 새 버전이 배포되면 예전 화면이 찾던 스크립트 조각이 사라져요. 그때는 한 번만 새로고침해서 새 버전을 받아요.
window.addEventListener('vite:preloadError',e=>{const key='throit-reloaded';if(sessionStorage.getItem(key))return;sessionStorage.setItem(key,'1');e.preventDefault();location.reload();});
window.addEventListener('load',()=>setTimeout(()=>sessionStorage.removeItem('throit-reloaded'),10000));
ReactDOM.createRoot(document.getElementById('root')!).render(<App/>);
