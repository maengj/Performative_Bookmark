// fade.js

// 페이지가 로드되면 fade-out 상태 제거 → 자연스럽게 fade-in
document.addEventListener("DOMContentLoaded", () => {
  document.body.classList.remove("fade-out");
});

/**
 * 페이지를 페이드아웃 후 이동
 * @param {string} url - 이동할 페이지 주소
 */
function navigateWithFade(url) {
  document.body.classList.add("fade-out");

  // CSS의 transition과 시간 맞추기 (0.4s)
  setTimeout(() => {
    window.location.href = url;
  }, 400);
}

const referenceStage = document.querySelector(".reference-stage");
let stageScale = 1;

if (referenceStage) {
  function fitReferenceStage() {
    const viewportWidth = document.documentElement.clientWidth;
    const viewportHeight = document.documentElement.clientHeight;
    stageScale = Math.min(viewportWidth / 2560, viewportHeight / 1440);

    referenceStage.style.setProperty("--stage-scale", stageScale);
    referenceStage.style.setProperty("--stage-width", `${viewportWidth / stageScale}px`);
    referenceStage.style.setProperty("--stage-height", `${viewportHeight / stageScale}px`);
  }

  fitReferenceStage();
  window.addEventListener("resize", fitReferenceStage);
}

// 기존 데이터 JS 파일을 필요한 화면에서만 불러옵니다.
function loadDataScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.onload = resolve;
    script.onerror = () => {
      script.remove();
      reject(new Error(`데이터 로드 실패: ${src}`));
    };
    document.head.appendChild(script);
  });
}
