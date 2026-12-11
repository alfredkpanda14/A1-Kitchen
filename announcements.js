/* A1 Kitchen: announcements box on the home page (public, read only) */
(function () {
  const box = document.getElementById("announcements");
  if (!box || typeof supabaseClient === "undefined" || !supabaseClient) {
    return;
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) {
      node.className = className;
    }
    if (text !== undefined && text !== null) {
      node.textContent = text;
    }
    return node;
  }

  async function show() {
    try {
      const { data, error } = await supabaseClient.rpc("get_announcements");
      if (error || !Array.isArray(data) || data.length === 0) {
        return;
      }
      box.textContent = "";
      data.forEach((item) => {
        const card = el("article", "announce-card");
        card.appendChild(el("h2", "announce-title", item.title));
        card.appendChild(el("p", "announce-text", item.message));
        // Only https links are shown (the database also checks this)
        if (
          typeof item.link_url === "string" &&
          /^https:\/\//.test(item.link_url)
        ) {
          const link = el("a", "button button-secondary", "Read more");
          link.href = item.link_url;
          link.rel = "noopener";
          card.appendChild(link);
        }
        box.appendChild(card);
      });
      box.hidden = false;
    } catch (error) {
      /* the box simply stays hidden */
    }
  }

  show();
})();
