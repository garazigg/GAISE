document.addEventListener("DOMContentLoaded", () => {
  const activitiesListEl = document.getElementById("activities-list");
  const activitySelect = document.getElementById("activity");
  const signupForm = document.getElementById("signup-form");
  const messageEl = document.getElementById("message");

  let activities = {};

  // Utility: make initials from email local part
  function initialsFromEmail(email) {
    const local = email.split("@")[0];
    const parts = local.split(/[\.\_\-\+]+/).filter(Boolean);
    if (parts.length === 0) return local.slice(0, 2).toUpperCase();
    if (parts.length === 1) {
      return parts[0].slice(0, 2).toUpperCase();
    }
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }

  function showMessage(text, type = "info") {
    messageEl.textContent = text;
    messageEl.className = `message ${type}`;
    messageEl.classList.remove("hidden");
    setTimeout(() => {
      messageEl.classList.add("hidden");
    }, 4000);
  }

  async function fetchActivities() {
    try {
      const res = await fetch("/activities");
      activities = await res.json();
      renderActivities();
      populateSelect();
    } catch (err) {
      showMessage("Error loading activities", "error");
      console.error(err);
    }
  }

  function populateSelect() {
    // clear existing options except placeholder
    const placeholder = activitySelect.querySelector('option[value=""]');
    activitySelect.innerHTML = "";
    if (placeholder) activitySelect.appendChild(placeholder);
    Object.keys(activities).forEach((name) => {
      const opt = document.createElement("option");
      opt.value = name;
      opt.textContent = name;
      activitySelect.appendChild(opt);
    });
  }

  function createAvatar(email, small = false) {
    const span = document.createElement("span");
    span.className = `avatar${small ? " small" : ""}`;
    span.title = email;
    span.textContent = initialsFromEmail(email);
    return span;
  }

  function renderActivities() {
    activitiesListEl.innerHTML = "";
    Object.entries(activities).forEach(([name, data]) => {
      const card = document.createElement("div");
      card.className = "activity-card";

      // Header
      const h4 = document.createElement("h4");
      h4.textContent = name;

      // Description and schedule
      const desc = document.createElement("p");
      desc.textContent = data.description;

      const sched = document.createElement("p");
      sched.textContent = data.schedule;

      // Participants section
      const participantsWrap = document.createElement("div");
      participantsWrap.className = "participants";

      const header = document.createElement("div");
      header.className = "participants-header";

      const info = document.createElement("div");
      info.className = "participants-info";

      // avatars (up to 4) and +n badge
      const avatars = document.createElement("div");
      avatars.className = "avatars";

      const maxPreview = 4;
      const total = data.participants.length;
      data.participants.slice(0, maxPreview).forEach((email) => {
        avatars.appendChild(createAvatar(email, true));
      });
      if (total > maxPreview) {
        const more = document.createElement("div");
        more.className = "more-badge";
        more.textContent = `+${total - maxPreview}`;
        more.title = `${total} participants`;
        avatars.appendChild(more);
      }

      const count = document.createElement("div");
      count.className = "participants-count";
      count.textContent = `${total} ${total === 1 ? "participant" : "participants"}`;

      info.appendChild(avatars);
      info.appendChild(count);

      // toggle button
      const toggle = document.createElement("button");
      toggle.className = "toggle-btn";
      toggle.setAttribute("aria-expanded", "false");
      toggle.innerHTML = `Show list <span class="caret">▾</span>`;

      header.appendChild(info);
      header.appendChild(toggle);

      // full participant list
      const list = document.createElement("ul");
      list.className = "participant-list";
      data.participants.forEach((email) => {
        const li = document.createElement("li");
        const av = createAvatar(email);
        const span = document.createElement("span");
        span.textContent = email;
        span.style.fontSize = "14px";
        li.appendChild(av);
        li.appendChild(span);
        list.appendChild(li);
      });

      // toggle behavior
      toggle.addEventListener("click", () => {
        const expanded = toggle.getAttribute("aria-expanded") === "true";
        toggle.setAttribute("aria-expanded", String(!expanded));
        toggle.firstChild.textContent = expanded ? "Show list " : "Hide list ";
        if (!expanded) {
          list.classList.add("expanded");
        } else {
          list.classList.remove("expanded");
        }
      });

      participantsWrap.appendChild(header);
      participantsWrap.appendChild(list);

      // Assemble card
      card.appendChild(h4);
      card.appendChild(desc);
      card.appendChild(sched);
      card.appendChild(participantsWrap);

      activitiesListEl.appendChild(card);
    });
  }

  signupForm.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const form = ev.target;
    const formData = new FormData(form);
    const email = formData.get("email") || document.getElementById("email")?.value;
    const activity = formData.get("activity") || document.getElementById("activity")?.value;

    if (!email || !activity) {
      showMessage("Please provide both email and activity", "error");
      return;
    }

    try {
      const encoded = encodeURIComponent(activity);
      const res = await fetch(`/activities/${encoded}/signup?email=${encodeURIComponent(email)}`, {
        method: "POST",
      });

      if (!res.ok) {
        const err = await res.json().catch(() => null);
        showMessage(err?.detail || "Signup failed", "error");
        return;
      }

      const body = await res.json();
      showMessage(body.message || "Signed up!", "success");

      // Update local model and re-render (optimistic)
      if (activities[activity]) {
        activities[activity].participants.push(email);
        renderActivities();
        populateSelect();
      } else {
        // re-fetch if model out of sync
        fetchActivities();
      }
      form.reset();
    } catch (err) {
      showMessage("Network error during signup", "error");
      console.error(err);
    }
  });

  // Initialize
  fetchActivities();
});
