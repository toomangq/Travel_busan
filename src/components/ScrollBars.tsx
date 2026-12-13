"use client";

import { useEffect } from "react";

// 휴대폰에서는 스크롤바가 숨어 있어, 아래에 내용이 더 있는지 알 수 없음.
// data-scrollbar를 붙인 창이 넘칠 때 오른쪽에 위치 막대를 그림 (보여 주기 전용, 터치는 창으로 통과)
const QUERY = "(max-width: 639px), (pointer: coarse)";

export default function ScrollBars() {
  useEffect(() => {
    const media = window.matchMedia(QUERY);
    const layer = document.createElement("div");
    layer.className = "scrollbar-layer";
    layer.setAttribute("aria-hidden", "true");
    document.body.appendChild(layer);

    let frame = 0;
    let timer = 0;

    const draw = () => {
      frame = 0;
      const boxes = media.matches ? document.querySelectorAll<HTMLElement>("[data-scrollbar]") : [];
      let used = 0;
      boxes.forEach((box) => {
        const { scrollHeight, clientHeight, scrollTop } = box;
        if (scrollHeight - clientHeight <= 2) return;
        const rect = box.getBoundingClientRect();
        const style = getComputedStyle(box);
        // 둥근 모서리를 피해 위아래를 띄움
        const inset = Math.max(4, parseFloat(style.borderTopRightRadius) * 0.6);
        const top = rect.top + inset;
        const height = rect.height - inset * 2;
        const left = rect.right - parseFloat(style.borderRightWidth) - 7;
        if (height < 24) return;
        // 다른 창에 가려졌거나 화면 밖이면 그리지 않음
        const hit = document.elementFromPoint(left, top + height / 2);
        if (!hit || !box.contains(hit)) return;

        const track = (layer.children[used++] ?? layer.appendChild(createTrack())) as HTMLElement;
        const thumb = track.firstElementChild as HTMLElement;
        const size = Math.max(24, (height * clientHeight) / scrollHeight);
        const ratio = Math.min(1, Math.max(0, scrollTop / (scrollHeight - clientHeight)));
        track.style.cssText = `top:${top}px;left:${left}px;height:${height}px`;
        thumb.style.cssText = `height:${size}px;transform:translateY(${(height - size) * ratio}px)`;
      });
      while (layer.children.length > used) layer.lastElementChild!.remove();
    };

    const schedule = () => {
      frame ||= requestAnimationFrame(draw);
    };
    // 창이 열리거나 접히는 움직임이 끝난 뒤의 위치로 한 번 더 그림
    const update = () => {
      schedule();
      clearTimeout(timer);
      timer = window.setTimeout(schedule, 350);
    };

    // 지도(svg) 안의 변화와 막대 자신의 변화는 무시
    const observer = new MutationObserver((records) => {
      if (records.some(({ target }) => !(target instanceof SVGElement) && !layer.contains(target))) update();
    });
    observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true });
    const events = ["scroll", "transitionend", "animationend", "load"] as const;
    events.forEach((name) => document.addEventListener(name, update, true));
    window.addEventListener("resize", update);
    media.addEventListener("change", update);
    update();

    return () => {
      observer.disconnect();
      events.forEach((name) => document.removeEventListener(name, update, true));
      window.removeEventListener("resize", update);
      media.removeEventListener("change", update);
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      layer.remove();
    };
  }, []);

  return null;
}

function createTrack() {
  const track = document.createElement("div");
  track.className = "scrollbar-track";
  track.appendChild(document.createElement("div"));
  return track;
}
