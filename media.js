/* =========================================================================
   셀러부스트 AI — media.js
   사진·동영상 첨부 (모바일·삼성 인터넷 포함) 안정 로딩
   - 사진: 최대 1600px로 줄여 메모리 절약, 실패 시 원본으로 폴백
   - 동영상: 메타데이터·길이·썸네일 추출, 지원 코덱 확인
   ========================================================================= */
(function () {
  'use strict';
  const SB = window.SB = window.SB || {};

  const LIMIT = { photoMB: 8, videoMB: 50, photoMax: 6, videoMax: 3, room: 6 };
  const IMG_RE = /^image\//i;
  const VID_RE = /^video\//i;

  function ext(name) { return String(name || '').split('.').pop().toLowerCase(); }

  function isVideoFile(f) {
    if (VID_RE.test(f.type || '')) return true;
    return /^(mp4|mov|webm|m4v|ogv)$/.test(ext(f.name)) && !IMG_RE.test(f.type || '');
  }
  function isImageFile(f) {
    if (IMG_RE.test(f.type || '')) return true;
    return /^(jpe?g|png|webp|gif|heic|heif|bmp|avif)$/.test(ext(f.name));
  }

  function dataUrlToBlob(url) {
    const m = String(url).match(/^data:([^;]+);base64,(.*)$/);
    if (!m) return null;
    const bin = atob(m[2]);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: m[1] });
  }

  /* 이미지 → 축소된 dataURL + 요소 */
  function loadImage(file) {
    return new Promise(function (resolve, reject) {
      const url = URL.createObjectURL(file);
      const done = function (img) {
        let w = img.width || img.naturalWidth, h = img.height || img.naturalHeight;
        const MAX = 1600;
        let dataUrl = '';
        try {
          if (Math.max(w, h) > MAX) {
            const s = MAX / Math.max(w, h);
            w = Math.round(w * s); h = Math.round(h * s);
          }
          const c = document.createElement('canvas');
          c.width = Math.max(1, w); c.height = Math.max(1, h);
          const cx = c.getContext('2d');
          cx.drawImage(img, 0, 0, c.width, c.height);
          dataUrl = c.toDataURL('image/jpeg', 0.9);
        } catch (e) { dataUrl = ''; }
        if (!dataUrl) {
          // 캔버스 실패(메모리·보안) → 원본 dataURL 폴백
          const fr = new FileReader();
          fr.onload = function () {
            resolve({ kind: 'image', name: file.name, size: file.size, img: img, dataUrl: fr.result, width: img.width, height: img.height, url: url });
          };
          fr.onerror = function () { URL.revokeObjectURL(url); reject(new Error('사진을 읽지 못했습니다.')); };
          fr.readAsDataURL(file);
          return;
        }
        resolve({ kind: 'image', name: file.name, size: file.size, img: img, dataUrl: dataUrl, width: w, height: h, url: url });
      };

      const img = new Image();
      img.onload = function () { done(img); };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error((file.name || '사진') + ' 파일을 열 수 없습니다. JPG·PNG로 저장해 다시 시도해 주세요.'));
      };
      img.src = url;
      setTimeout(function () { if (!img.complete) { try { URL.revokeObjectURL(url); } catch (e) {} reject(new Error('사진을 불러오는 데 시간이 너무 오래 걸립니다.')); } }, 20000);
    });
  }

  /* 동영상 → 요소 + 길이 + 썸네일 */
  function loadVideo(file) {
    return new Promise(function (resolve, reject) {
      if (LIMIT.videoMB && file.size > LIMIT.videoMB * 1024 * 1024) {
        reject(new Error((file.name || '동영상') + ' 파일이 ' + LIMIT.videoMB + 'MB를 넘습니다. 짧게 잘라서 넣어 주세요.'));
        return;
      }
      const url = URL.createObjectURL(file);
      const v = document.createElement('video');
      v.muted = true; v.defaultMuted = true; v.playsInline = true; v.setAttribute('playsinline', '');
      v.preload = 'auto'; v.crossOrigin = 'anonymous'; v.loop = true;
      let settled = false;
      const fail = function (msg) {
        if (settled) return;
        settled = true;
        try { URL.revokeObjectURL(url); } catch (e) {}
        reject(new Error(msg || '동영상을 재생할 수 없는 형식입니다. MP4(H.264)로 변환해 주세요.'));
      };
      const ok = async function () {
        if (settled) return;
        settled = true;
        const w = v.videoWidth || 720, h = v.videoHeight || 1280;
        let dur = isFinite(v.duration) ? v.duration : 0;
        // MediaRecorder로 만든 webm 등은 duration 메타데이터가 없다 → 끝까지 탐색해 길이를 얻는다
        if (!dur) {
          dur = await new Promise(function (res) {
            let finished = false;
            const finish = function (val) {
              if (finished) return;
              finished = true;
              res(isFinite(val) && val > 0 ? val : 0);
            };
            const onUpdate = function () {
              if (isFinite(v.duration) && v.duration > 0) {
                v.removeEventListener('timeupdate', onUpdate);
                finish(v.duration);
              }
            };
            v.addEventListener('timeupdate', onUpdate);
            try { v.currentTime = 1e6; } catch (e) {}
            setTimeout(function () { finish(v.duration); }, 1400);
          });
          try { v.currentTime = 0; } catch (e) {}
        }
        // 대표 프레임
        const grab = function () {
          let poster = '';
          try {
            const c = document.createElement('canvas');
            const MAX = 900;
            const s = Math.min(1, MAX / Math.max(w, h));
            c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(h * s));
            c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
            poster = c.toDataURL('image/jpeg', 0.86);
          } catch (e) { poster = ''; }
          v.pause();
          try { v.currentTime = 0; } catch (e) {}
          const posterImg = new Image();
          posterImg.src = poster || '';
          resolve({ kind: 'video', name: file.name, size: file.size, video: v, url: url, poster: poster, posterImg: posterImg, width: w, height: h, duration: dur, dataUrl: poster });
        };
        // 첫 프레임이 준비될 때까지 살짝 앞으로
        try {
          v.currentTime = Math.min(0.15, (dur || 1) / 3);
        } catch (e) { grab(); return; }
        let grabbed = false;
        const onSeek = function () { if (grabbed) return; grabbed = true; grab(); };
        v.addEventListener('seeked', onSeek, { once: true });
        setTimeout(function () { if (!grabbed) { grabbed = true; grab(); } }, 1500);
      };

      v.addEventListener('loadeddata', ok, { once: true });
      v.addEventListener('error', function () {
        fail('동영상을 재생할 수 없는 형식입니다(' + (file.name || '') + '). MP4(H.264) 권장 · 아이폰 MOV는 HEVC일 수 있습니다.');
      }, { once: true });
      setTimeout(function () {
        if (settled) return;
        if (v.readyState >= 2) ok();
        else fail('동영상을 불러오는 데 실패했습니다. 파일을 확인해 주세요.');
      }, 12000);
      v.src = url;
      try { v.load(); } catch (e) {}
    });
  }

  /* 파일 배열 → 미디어 아이템 (사진·동영상 섞어서, 입력 순서 유지) */
  async function read(files, maxItems) {
    const list = Array.prototype.slice.call(files || []);
    const room = Math.max(0, (maxItems || LIMIT.room));
    const picked = list.filter(function (f) { return isVideoFile(f) || isImageFile(f); });
    if (!picked.length) throw new Error('지원하지 않는 파일입니다. JPG·PNG 사진 또는 MP4·WebM 동영상을 넣어 주세요.');
    const out = [];
    const errors = [];
    for (let i = 0; i < picked.length && out.length < room; i++) {
      const f = picked[i];
      try {
        if (isVideoFile(f)) out.push(await loadVideo(f));
        else {
          if (f.size > LIMIT.photoMB * 1024 * 1024) throw new Error((f.name || '사진') + ' 파일이 ' + LIMIT.photoMB + 'MB를 넘습니다.');
          out.push(await loadImage(f));
        }
      } catch (e) { errors.push(e.message || String(e)); }
    }
    if (!out.length && errors.length) throw new Error(errors[0]);
    out.errors = errors;
    return out;
  }

  function release(item) {
    try { if (item && item.url) URL.revokeObjectURL(item.url); } catch (e) {}
  }

  SB.media = {
    limits: LIMIT,
    read: read,
    release: release,
    isVideo: function (f) { return isVideoFile(f); },
    isImage: function (f) { return isImageFile(f); },
    fmtMB: function (bytes) { return (bytes / 1048576).toFixed(1) + 'MB'; },
    fmtDur: function (s) {
      s = Math.max(0, Math.round(s || 0));
      return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    }
  };
})();
