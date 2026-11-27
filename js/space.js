// HTML이 완전히 로드되고 파싱된 후 스크립트 실행 (fade-in 효과)
document.addEventListener("DOMContentLoaded", function () {
  document.body.classList.add("fade-in");
});

// --- 전역 상수 및 변수 ---
const BOX_WIDTH = 600; // SCSS의 $box-width와 일치
const BOX_HEIGHT = 400; // SCSS의 $box-height와 일치
const BOX_DEPTH = 1000; // SCSS의 $box-depth와 일치

var currentX = 0; // 스테이지의 X축 현재 위치
var currentY = 0; // ← Y축 위치 추가
var currentZ = 800; // ⬅️ 시작 줌 레벨 (스크린샷에 맞춰 250으로 설정, 이 값으로 시작 깊이 조절)

const cursorElement = document.querySelector(".cursor"); // 커스텀 커서 요소
const followerElement = document.querySelector(".cursor-follower"); // 커스텀 커서 팔로워 요소

var cellNumData = {
  145: "209번째 셀 텍스트",
};
// --- 3D 스테이지 및 카메라 제어 함수 ---

// .stage 요소의 transform을 업데이트하는 함수
function updateStageTransform() {
  const initialStageZ = -(BOX_DEPTH / 2.5); // 박스 중심을 기준으로 초기 Z위치 (터널 입구가 z=0에 오도록)
  $(".stage").css(
    "transform",
    "translate(-50%, -50%)" +
      " translateX(" +
      currentX +
      "px)" +
      " translateY(" +
      currentY +
      "px)" + // ← 여기
      " translateZ(" +
      (initialStageZ + currentZ) +
      "px)" +
      " scale(1)"
  );
}

// bulb_light (커서 조명 효과) 위치 업데이트 함수
function updateBulbPosition(e_pageX, e_pageY) {
  const $frontGrid = $(".rect-front"); // 기준면: 터널 가장 안쪽 벽의 그리드 영역
  if (!$frontGrid.length) return;

  const frontGridOffset = $frontGrid.offset(); // .rect-front의 화면상 위치

  // 마우스 위치를 .rect-front 기준으로 변환
  let relativeX = (e_pageX - frontGridOffset.left) / stageScale;
  let relativeY = (e_pageY - frontGridOffset.top) / stageScale;

  // bulb_light의 중심이 마우스 커서를 따르도록 위치 조정 (너비/높이 300px의 절반인 150px 빼줌)
  const bulbOffsetX = 150;
  const bulbOffsetY = 150;

  $(".bulb_light").css({
    left: relativeX - bulbOffsetX + "px",
    top: relativeY - bulbOffsetY + "px",
  });
}

// --- jQuery 사용 이벤트 핸들러 ---

// 문서가 준비되면 실행 (DOM 요소 접근 가능 시점)
$(document).ready(function () {
  // 1. 그리드 셀 생성
  const cellSize = 50;
  const faceDimensions = {
    ".rect-front": { width: BOX_WIDTH, height: BOX_HEIGHT },
    ".rect-top": { width: BOX_WIDTH, height: BOX_DEPTH },
    ".rect-bottom": { width: BOX_WIDTH, height: BOX_DEPTH },
    ".rect-left": { width: BOX_DEPTH, height: BOX_HEIGHT },
    ".rect-right": { width: BOX_DEPTH, height: BOX_HEIGHT },
  };

  for (const selector in faceDimensions) {
    const dimensions = faceDimensions[selector];
    const $faceGridElement = $(selector);

    if ($faceGridElement.length) {
      const numCols = Math.floor(dimensions.width / cellSize);
      const numRows = Math.floor(dimensions.height / cellSize);
      var totalCells = 100;

      // $faceGridElement.css({
      //   "grid-template-columns": `repeat(${numCols}, 1fr)`,
      // });
      $faceGridElement.empty();

      if (selector == ".rect-front") {
        totalCells = 25;
      } else if (selector == ".rect-top") {
        totalCells = 75;
      } else if (selector == ".rect-bottom") {
        totalCells = 75;
      }

      for (let i = 0; i < totalCells; i++) {
        var html = `<div class="element grid-cell cell-${i}"></div>`;
        if (i == 46 && selector == ".rect-left") {
          html = `<div id="recommend" class="element grid-cell cell-${i}">Forgotten Bookmark</div>`;
        }
        if (i == 87 && selector == ".rect-right") {
          html = `<div id="unlabeled" class="element grid-cell cell-${i}">Unlabeled Items</div>`;
        }
        if (i == 50 && selector == ".rect-right") {
          html = `<div id="favorite" class="element grid-cell cell-${i}">Favorite</div>`;
        }
        if (i == 24 && selector == ".rect-left") {
          html = `<a id="next-step" class="element grid-cell cell-${i}" href="drawer2.html">NEXT SPACE >></a>`;
        }
        $faceGridElement.append(html);
      }
    } else {
      console.warn(`Grid element not found for selector: ${selector}`);
    }
  }

  // 2. 페이지 전환 버튼 이벤트
  $("#index").click(function () {
    $("body")
      .addClass("fade-out")
      .one("transitionend", function () {
        window.location.href = "list_index.html";
      });
  });
  $("#cards").click(function () {
    $("body")
      .addClass("fade-out")
      .one("transitionend", function () {
        window.location.href = "card_stack.html";
      });
  });
  $("#drawer").click(function () {
    $("body")
      .addClass("fade-out")
      .one("transitionend", function () {
        window.location.href = "drawer2.html";
      });
  });

  let bookmarkPromise;
  const loadedPanels = new Set();

  async function loadBookmarkPanel(panel) {
    if (loadedPanels.has(panel)) return;
    loadedPanels.add(panel);
    try {
      bookmarkPromise ??= loadDataScript("data/bookmark_flat.js");
      await bookmarkPromise;
      const bookmarks = bookmark_flat.bookmarks;
      if (!bookmarks.length) return;

      if (panel === "recommend") {
        const choice = bookmarks[Math.floor(Math.random() * bookmarks.length)];
        const $win = $("#recommend-window");
        const imgUrl = choice.meta["og:image"];
        const saved = convertTimestampToYYYYMMDD(choice.date_added);

        $win.find(".rec-link").attr("href", choice.url || "#").text(choice.name || "제목 없음");
        $win.find(".ogimage").toggle(Boolean(imgUrl));
        if (imgUrl) $win.find(".ogimage").attr({ src: imgUrl, alt: choice.name || "" });
        $win.find(".desc").text(choice.meta.description || "");
        $win.find(".date").text(saved === "1601-01-01" ? "-" : saved);
      } else {
        const remaining = bookmarks.slice();
        $("#unlabeled-window p.url").each(function () {
          const [bookmark] = remaining.splice(Math.floor(Math.random() * remaining.length), 1);
          if (!bookmark) return;
          const $icon = $("<div>").addClass("favi");
          if (bookmark.icons?.[0]) $icon.css("background-image", `url("${bookmark.icons[0]}")`);
          const $link = $("<a>")
            .attr({ href: bookmark.url || "#", target: "_blank", rel: "noopener" })
            .append($icon, document.createTextNode(" " + (bookmark.name || "제목 없음")));
          $(this).empty().append($link);
        });
      }
    } catch (error) {
      bookmarkPromise = undefined;
      loadedPanels.delete(panel);
      console.error("북마크 데이터 로드 실패:", error);
    }
  }

  // 4. 버튼 클릭 윈도우 오픈/클로즈 토글
  $("#recommend, #unlabeled, #about, #favorite").on("click", function () {
    const panel = this.id;
    if (panel === "recommend" || panel === "unlabeled") loadBookmarkPanel(panel);
    const windowId = "#" + panel + "-window";
    const isActive = $(this).hasClass("active"); // 'active' 또는 'display' 클래스로 상태 관리 통일

    if (isActive) {
      $(this).removeClass("active");
    } else {
      $(this).addClass("active");
    }
    $(windowId).slideToggle(200);
  });

  // 초기 스테이지 위치 설정
  updateStageTransform();
});

// --- 전역 이벤트 핸들러 ---

// 마우스 휠 이벤트: Z축 줌 인/아웃
let previousFace;
$(window).on("wheel", function (e) {
  if (e.originalEvent.deltaY > 0) {
    currentZ += 4; // 줌인
  } else {
    currentZ -= 4; // 줌아웃
  }
  // Z축 이동 범위 제한
  currentZ = Math.max(800, Math.min(BOX_DEPTH + 300, currentZ));
  updateStageTransform();
  e.preventDefault(); // 페이지 스크롤 방지

  const activeFace = currentZ < 1000 ? 1 : currentZ < 1080 ? 2 :
    currentZ < 1160 ? 3 : currentZ < 1220 ? 4 : 0;
  if (activeFace !== previousFace) {
    for (let index = 1; index <= 4; index++) {
      const $face = $(`.face-img-${index}`).stop(true, true);
      if (index === activeFace) $face.fadeIn();
      else $face.fadeOut();
    }
    previousFace = activeFace;
  }
});

const motionLights = Array.from(document.querySelectorAll(".light-source"));
let previousLight = -1;
let nextLightTime = 0;

function pulseMotionLight() {
  const now = performance.now();
  if (now < nextLightTime || motionLights.length === 0) return;

  // 같은 위치가 연달아 켜지지 않도록 직전 조명을 제외합니다.
  const candidates = motionLights.filter((_, index) => index !== previousLight);
  const light = (candidates.length ? candidates : motionLights)[
    Math.floor(Math.random() * (candidates.length || motionLights.length))
  ];
  previousLight = motionLights.indexOf(light);
  nextLightTime = now + 650;
  light.classList.add("is-lit");
  window.setTimeout(() => light.classList.remove("is-lit"), 720);
}

// 마우스 이동 이벤트: 스테이지 X축 이동, bulb_light 위치 업데이트, 커스텀 커서 위치 업데이트
$(document).on("mousemove", function (e) {
  pulseMotionLight();
  if (!$(e.target).closest("#next-step, #recommend, #unlabeled, #favorite, .window, .step-circle").length) {
    // 1. 스테이지 X축 이동 (카메라 패닝 효과)
    const windowWidth = $(window).width();
    const centerX = windowWidth / 2;
    const diffX = e.clientX - centerX;
    const maxTranslation = 150;
    currentX = (diffX / centerX) * maxTranslation * 0.5;
    // Y축 추가
    const windowHeight = $(window).height();
    const centerY = windowHeight / 2;
    const diffY = e.clientY - centerY;
    currentY = (diffY / centerY) * maxTranslation * 0.2;
    updateStageTransform();
  }

  // 2. bulb_light 위치 업데이트
  updateBulbPosition(e.pageX, e.pageY);

  // 3. 커스텀 커서 위치 업데이트
  if (cursorElement && followerElement) {
    cursorElement.style.left = `${e.clientX}px`;
    cursorElement.style.top = `${e.clientY}px`;
    followerElement.style.left = `${e.clientX}px`;
    followerElement.style.top = `${e.clientY}px`;
  }
});

$(document).ready(function () {
  $("#home").on("click", function () {
    window.location.href = "index.html";
  });
  $("#index-btn").on("click", function () {
    window.location.href = "list_index.html";
  });
  $("#cards-btn").on("click", function () {
    window.location.href = "card_stack.html";
  });
  $("#drawer-btn").on("click", function () {
    window.location.href = "drawer2.html";
  });

  $(".step-circle").on("mouseover", function () {
    var t = $(this).attr("target");
    $("." + t).fadeIn();
  });
  $(".step-circle").on("mouseout", function () {
    $(".step-img img").fadeOut();
  });
});
function convertTimestampToYYYYMMDD(microTimestamp) {
  // 1. 마이크로초를 밀리초로 변환
  const milliTimestamp = Math.floor(microTimestamp / 1000);

  // 2. 크롬 에포크(1601-01-01)와 유닉스 에포크(1970-01-01) 차이(밀리초)
  const epochDiffMs = 11644473600000;

  // 3. 유닉스 타임스탬프(밀리초)로 변환
  const unixMilliTimestamp = milliTimestamp - epochDiffMs;

  // 4. Date 객체 생성 (UTC 기준)
  const date = new Date(unixMilliTimestamp);

  // 5. yyyy-mm-dd 포맷팅
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");

  return `${yyyy}-${mm}-${dd}`;
}
