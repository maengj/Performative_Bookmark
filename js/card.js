document.addEventListener("DOMContentLoaded", function () {
  document.body.classList.add("fade-in");
});

async function initializeCards() {
  var eventCount = 0;
  const stack = document.getElementById("stack");
  const toggleBtn = document.getElementById("toggle-view");
  const books = [];
  let currentTopIndex = 0;
  let isGrid = false;

  const params = new URLSearchParams(window.location.search);
  const category = params.get("cate"); // "Development"
  const bigcategory = params.get("bigcate"); // "Development"
  const categoryLink = document.querySelector(".big-cate");
  categoryLink.hidden = !bigcategory;
  if (bigcategory) {
    categoryLink.textContent = " > " + bigcategory;
    categoryLink.href = `drawer2.html?bigcate=${encodeURIComponent(bigcategory)}`;
  }
  document.querySelector(".cates").textContent = " > " + (category || "All");

  let modelData;
  if (category && bigcategory === "folder") {
    await loadDataScript("data/category_sorted.js");
    modelData = category_sorted.find((group) => group.name === category)?.items;
  } else if (category && bigcategory === "tag") {
    await loadDataScript("data/tagcat_sorted.js");
    modelData = tagcat_sorted.find((group) => group.name === category)?.items;
  } else if (category && bigcategory === "date") {
    await loadDataScript("data/datecat_sorted.js");
    const group = datecat_sorted.find((group) => group.name === category);
    if (group) modelData = Object.values(group).filter(Array.isArray).flat();
  }
  if (!modelData) {
    await loadDataScript("data/bookmark_flat.js");
    modelData = bookmark_flat.bookmarks;
  }

  const cardImages = [];
  let gridVisit = 0;
  const gridImageObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!isGrid || !entry.isIntersecting) continue;
      loadCardImages(Number(entry.target.dataset.imageIndex));
      gridImageObserver.unobserve(entry.target);
    }
  }, { rootMargin: "300px" });

  function thumbnailSources(bookmark) {
    const meta = bookmark.meta ?? {};
    const sources = [meta["og:image"], meta["twitter:image"], meta["twitter:image:src"]];
    const urls = new Set();

    for (const source of sources) {
      if (typeof source !== "string" || !source.trim() || /^(null|undefined)$/i.test(source.trim())) continue;
      const path = source.trim();
      const isScreenshot = /^\.?\/?screenshots(?:-flat)?\//.test(path);

      try {
        const url = isScreenshot
          ? new URL(path.replace(/^\.?\//, "").split("/").map(encodeURIComponent).join("/"), document.baseURI)
          : new URL(path, bookmark.url);
        if (url.protocol === "http:" || url.protocol === "https:") urls.add(url.href);
        if (isScreenshot && !path.includes("screenshots-flat/")) {
          const filename = encodeURIComponent(path.split("/").pop());
          urls.add(new URL(`screenshots-flat/${filename}`, document.baseURI).href);
        }
      } catch {
        // 주소가 잘못된 후보는 건너뛰고 다음 이미지를 확인합니다.
      }
    }
    return urls;
  }

  function thumbnailLoads(url) {
    return new Promise((resolve) => {
      const image = new Image();
      const timeout = window.setTimeout(() => {
        finish(false);
        image.removeAttribute("src");
      }, 6000);

      function finish(loaded) {
        window.clearTimeout(timeout);
        image.onload = null;
        image.onerror = null;
        resolve(loaded);
      }

      image.onload = () => image.decode().then(() => finish(true), () => finish(false));
      image.onerror = () => finish(false);
      image.src = url;
    });
  }

  function showThumbnail(target, images) {
    target.style.backgroundImage = images.resolvedUrl ? `url("${images.resolvedUrl}")` : "";
    target.classList.toggle("thumbnail-unavailable", !images.resolvedUrl);
    target.textContent = images.resolvedUrl ? "" : images.title;
  }

  function loadCardImages(index) {
    const images = cardImages[index];
    if (!images) return;
    if (images.iconUrl) images.icon.style.backgroundImage = `url("${images.iconUrl}")`;
    if (images.resolvedUrl || images.lastGridVisit === gridVisit) return images.pending;
    if (images.pending) return images.pending;
    images.lastGridVisit = gridVisit;

    images.pending = (async () => {
      for (const url of images.sources) {
        if (await thumbnailLoads(url)) {
          images.resolvedUrl = url;
          break;
        }
      }
      showThumbnail(images.front, images);
    })().finally(() => {
      images.pending = null;
    });
    return images.pending;
  }

  // 카드 면의 높이에 맞춰 표 전체를 같은 비율로 줄입니다.
  const cardTableObserver = new ResizeObserver((entries) => {
    for (const { target: table } of entries) {
      const faceHeight = table.parentElement.clientHeight;
      if (faceHeight && table.offsetHeight) {
        const scale = Math.min(1, faceHeight / table.offsetHeight);
        table.style.setProperty("--card-table-scale", scale);
      }
    }
  });

  function closeCardPreview(preview) {
    cardTableObserver.unobserve(preview.querySelector(".card-table"));
    preview.remove();
  }

  const stackCards = document.createDocumentFragment();

  modelData.forEach((d, i) => {
    // 1) 카드 생성 & 이벤트 등록

    const book = document.createElement("div");
    book.className = "book";
    book.style.transform = `rotateX(90deg) translateZ(${i * 100}px)`;

    // ─── card-content 래퍼 ───
    const content = document.createElement("div");
    content.className = "card-content";

    // 앞면
    const front = document.createElement("div");
    front.className = "face front";

    // 뒷면
    const callNo = d.guid?.slice(-17) || "-";
    const savedDate = convertTimestampToYYYYMMDD(d["date_added"]);
    const back = document.createElement("div");
    back.className = "face back card";
    back.innerHTML = `
      <div class="card-table">
        <div class="row card-header">
          <div class="icon" style="background-size:cover"></div>

          <a href="${d["url"]}" target="_blank" class="card_title"> ${
      d["name"]
    }</a>
        </div>
        <div class="row">
          <div class="mono-left">Call.No</div>
          <div class="mono-right">${
            d["category"] ? d["category"] : ""
          } ${callNo}</div>
        </div>
        <div class="row">
          <div class="mono-left">SAVED DATE</div>
          <div class="mono-right">${
            savedDate === "1601-01-01" ? "-" : savedDate
          }</div>
        </div>
        <div class="row">
          <div class="mono-left">DESCRIPTION</div>
          <div class="desc">${
            d.meta?.description || "-"
          }</div>
        </div>
        <div class="row">
            <div class="mono-left">LOCATION.</div>
            <div class="mono-right" style="text-transform:uppercase">SPACE / ${[bigcategory, category].filter(Boolean).join(" / ") || "All"} ${i}</div>
        </div>
        <div class="row">
          <div class="center">
            MEMO. <span class="serif-right">Please add a memo!</span>
          </div>
        </div>
        <div class="row">
          <div class="center">TAGS. <span class="mono-right">AI/DESIGN/TOOLS/ORG</span></div>
        </div>
      </div>

      `;
    // <div class="memo" contenteditable="true">memo</div>

    cardTableObserver.observe(back.querySelector(".card-table"));
    content.append(front, back);
    book.appendChild(content);
    stackCards.appendChild(book);
    book.dataset.imageIndex = i;
    const images = {
      front,
      sources: thumbnailSources(d),
      title: d.name || "Untitled Bookmark",
      icon: back.querySelector(".icon"),
      iconUrl: d.icons?.[0],
    };
    showThumbnail(front, images);
    cardImages.push(images);
    books.push(book);
    book.style.transition = "transform 2s ease-in";

    // ─── 클릭(뒤집기 또는 preview) ───
    book.addEventListener("click", (event) => {
      event.stopPropagation(); // 이벤트 버블링 방지
      const thumbnail = loadCardImages(i);

      if (document.body.classList.contains("grid-view")) {
        // 그리드 모드: .book 요소에 flipped 클래스 토글
        book.classList.toggle("flipped");
        // 그림자나 transform 인라인 스타일을 초기화하려면 아래 두 줄을 유지하거나 삭제하세요.
        const content = book.querySelector(".card-content");
        content.style.transform = ""; // 호버로 인한 transform 초기화
        content.style.boxShadow = "0 12px 24px rgba(0,0,0,0.1)";
        return;
      } else {
        // Stack 모드: 기존 preview-layer 로직
        const existing = document.querySelector(".preview-layer");
        if (existing) {
          closeCardPreview(existing);
          if (existing.dataset.bookIndex === i.toString()) {
            return;
          }
        }

        const preview = document.createElement("div");
        preview.className = "preview-layer";
        preview.dataset.bookIndex = i.toString(); // 어떤 책에서 열렸는지 인덱스 저장

        const pf = document.createElement("div");
        pf.className = "preview-front";
        showThumbnail(pf, cardImages[i]);
        if (thumbnail) thumbnail.then(() => showThumbnail(pf, cardImages[i]));

        const pb = document.createElement("div");
        pb.className = "preview-back";
        pb.innerHTML = back.innerHTML;

        preview.append(pf, pb);
        preview.addEventListener("click", (e) => {
          e.stopPropagation(); // preview-layer 내부 클릭 시 document 클릭 이벤트 방지
          preview.style.transform = preview.style.transform.includes(
            "rotateY(180deg)"
          )
            ? "rotateY(0deg)"
            : "rotateY(180deg)";
        });
        document.body.appendChild(preview);
        cardTableObserver.observe(pb.querySelector(".card-table"));
      }
    });

    // ─── 마우스 이동(3D 기울기 + 쉐도우) ───
    book.addEventListener("mousemove", (e) => {
      if (!document.body.classList.contains("grid-view")) return;
      const r = book.getBoundingClientRect();

      const px = (e.clientX - r.left - r.width / 2) / (r.width / 2);
      const py = (e.clientY - r.top - r.height / 2) / (r.height / 2);
      const rotX = py * 2;
      const rotY = -px * 2;
      const shadowX = -px * 2;
      const shadowY = py * 2;
      const base = book.classList.contains("flipped")
        ? "rotateY(180deg) scale(0.8)"
        : "rotateY(0deg)";

      content.style.transform = `${base} rotateX(${rotX}deg) rotateY(${rotY}deg)`;
      content.style.boxShadow = `${shadowX}px ${shadowY}px 60px rgba(0,0,0,0.2)`;
    });

    book.addEventListener("mouseleave", () => {
      if (!document.body.classList.contains("grid-view")) return;
      const base = book.classList.contains("flipped")
        ? "rotateY(180deg) scale(0.8)"
        : "rotateY(0deg)";
      content.style.transform = `${base} rotateX(0deg) rotateY(0deg)`;
      content.style.boxShadow = "0 12px 24px rgba(0,0,0,0.1)";
    });
  });

  // `document`에 클릭 이벤트 리스너 추가 (가장 바깥 클릭 감지)
  document.addEventListener("click", (event) => {
    const existingPreview = document.querySelector(".preview-layer");
    if (existingPreview) {
      // 클릭된 요소가 preview-layer 자신이거나 그 자손이 아니라면 preview-layer를 닫음
      if (!existingPreview.contains(event.target)) {
        closeCardPreview(existingPreview);
      }
    }
  });

  stack.replaceChildren(stackCards);
  toggleBtn.disabled = false;

  // 2) Grid/Stack 토글
  toggleBtn.addEventListener("click", () => {
    document.querySelectorAll(".preview-layer").forEach(closeCardPreview);
    isGrid = !isGrid;
    document.body.classList.toggle("grid-view", isGrid);
    toggleBtn.textContent = isGrid ? "Stack" : "Grid";

    if (isGrid) {
      gridVisit++;
      books.forEach((book, index) => {
        if (!cardImages[index].resolvedUrl) gridImageObserver.observe(book);
      });
    } else {
      gridImageObserver.disconnect();
      currentTopIndex = 0;
      updateBookTransforms();
      books.forEach((b) => {
        const c = b.querySelector(".card-content");
        b.classList.remove("flipped");
        c.style.transform = "";
        c.style.boxShadow = "";
      });
    }
  });

  // 3) 휠 스크롤 (Stack 모드에서만)
  window.addEventListener("wheel", (e) => {
    eventCount++;
    if (document.body.classList.contains("grid-view")) return;
    if (eventCount > 3) {
      if (e.deltaY > 0 && currentTopIndex < books.length - 1) currentTopIndex++;
      else if (e.deltaY < 0 && currentTopIndex > 0) currentTopIndex--;
      updateBookTransforms();
      eventCount = 0;
    }
  });

  function updateBookTransforms() {
    books.forEach((book, i) => {
      const offset = i - currentTopIndex;
      book.style.transform = `rotateX(90deg) translateZ(${offset * 40}px)`;
      if (Math.abs(offset) <= 16) loadCardImages(i);
    });
  }

  // 4) 중간 클릭 카메라 회전(기존 로직)
  let isMiddle = false,
    lastX = 0,
    lastY = 0,
    rotX = 0,
    rotY = 0;
  document.addEventListener("mousedown", (e) => {
    if (e.button === 1) {
      e.preventDefault();
      isMiddle = true;
      lastX = e.clientX;
      lastY = e.clientY;
    }
  });
  document.addEventListener("mousemove", (e) => {
    if (!isMiddle) return;
    rotY += (e.clientX - lastX) * 0.5;
    rotX -= (e.clientY - lastY) * 0.5;
    stack.style.transform = `rotateX(${rotX}deg) rotateY(${rotY}deg)`;
    lastX = e.clientX;
    lastY = e.clientY;
  });
  document.addEventListener("mouseup", (e) => {
    if (e.button === 1) isMiddle = false;
  });

  currentTopIndex = 15;
  updateBookTransforms();
  setTimeout(() => {
    books.forEach((book) => {
      book.style.transition = "transform 0.2s ease";
    });
  }, 1500);

  // 커서 요소 가져오기
  const cursor = document.querySelector(".cursor");
  const follower = document.querySelector(".cursor-follower");

  // 마우스 움직임 추적
  document.addEventListener("mousemove", (e) => {
    const { clientX: x, clientY: y } = e;

    // 커서와 따라오는 원 위치 설정
    cursor.style.left = `${x}px`;
    cursor.style.top = `${y}px`;
    follower.style.left = `${x}px`;
    follower.style.top = `${y}px`;
  });
}

initializeCards().catch((error) => {
  console.error(error);
  document.getElementById("stack").innerHTML = '<p class="card-status" role="status" lang="ko">북마크 데이터를 불러오지 못했습니다. <a href="">다시 시도</a></p>';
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

  // 5. YYYY-mm-dd 포맷팅
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");

  return `${yyyy}-${mm}-${dd}`;
}
