const form = document.querySelector("#contact"), status = form.querySelector(".status");
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const f = new FormData(form), { email, site } = form.dataset;
  const body = `Plant: ${f.get("plant")}\nDirect sun: ${f.get("sun") || "not sure"}\n\n${f.get("message")}`;
  if (email) {
    location.href = `mailto:${email}?subject=${encodeURIComponent(`${site}: ${f.get("plant")}`)}&body=${encodeURIComponent(body)}`;
    status.textContent = "Your mail app should open now. Nothing is sent until you press send there.";
    return;
  }
  try { await navigator.clipboard.writeText(body); status.textContent = "Copied."; }
  catch { status.textContent = "Your browser blocked copying. Select the text and copy it by hand."; }
});
