// The vine on the menu bar grows as you read.
const post = document.querySelector(".post"), vine = document.querySelector(".vine");
const grow = () => {
  const r = post.getBoundingClientRect(), room = r.height - innerHeight;
  vine.style.setProperty("--g", Math.max(0, Math.min(1, room > 0 ? -r.top / room : 1)).toFixed(3));
};
addEventListener("scroll", grow, { passive: true });
addEventListener("resize", grow);
grow();
