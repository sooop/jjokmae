// PWA 연결: 서비스 워커 등록(static 빌드·보안 컨텍스트 한정)과 OS 의 '연결 프로그램' 실행으로 들어온 파일 받기.
// single(file://)·dev 에서는 서비스 워커를 쓰지 않는다.

export function registerServiceWorker(): void {
  if (__TARGET__ !== 'static' || !('serviceWorker' in navigator) || !window.isSecureContext) return;
  // 첫 화면 로딩과 겹치지 않게 load 뒤에 등록한다. 실패해도 앱은 그대로 쓴다.
  const go = () => void navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
  if (document.readyState === 'complete') go();
  else addEventListener('load', go, { once: true });
}

interface LaunchParams {
  files: FileSystemFileHandle[];
}
interface LaunchQueueLike {
  setConsumer(fn: (p: LaunchParams) => void | Promise<void>): void;
}

/** 설치된 앱을 .pdf 로 실행하면(manifest file_handlers) 그 파일들로 onFiles 가 불린다. 이미 열린 창으로도 들어온다 */
export function consumeLaunchFiles(onFiles: (files: File[]) => void): void {
  const q = (window as unknown as { launchQueue?: LaunchQueueLike }).launchQueue;
  if (!q) return;
  q.setConsumer(async (p) => {
    if (!p.files?.length) return;
    const files: File[] = [];
    for (const h of p.files) {
      try {
        files.push(await h.getFile());
      } catch {
        /* 권한 철회·삭제된 파일은 건너뛴다 */
      }
    }
    if (files.length) onFiles(files);
  });
}
