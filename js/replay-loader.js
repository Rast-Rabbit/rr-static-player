(function () {
  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, function (match) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      }[match];
    });
  }

  function characterImage(character) {
    return `./image/characters/${escapeHTML(character.imageIdentifier || "undefined")}.webp`;
  }

  function createPcStatus(character) {
    const id = escapeHTML(character.id);
    const name = escapeHTML(character.name);
    const hp = escapeHTML(character.hp);
    const maxHp = escapeHTML(character.max_hp);
    const erosion = escapeHTML(character.erosion);

    return `
      <div class="status status--pc${id}">
        <img class="status__image" data-name="${name}" src="${characterImage(character)}" alt="キャラクター">
        <div class="status__name">${name}</div>
        <div class="status__hp">Ｈ　Ｐ：<span id="hit-point-pc${id}">${hp}</span>/${maxHp}</div>
        <div class="status__ero">侵蝕率：<span id="erosion-pc${id}">${erosion}</span></div>
        <ul class="status__royces">
          <li id="pc${id}royce1" class="status__royce status__royce--d"></li>
          <li id="pc${id}royce2" class="status__royce status__royce--r"></li>
          <li id="pc${id}royce3" class="status__royce status__royce--r"></li>
          <li id="pc${id}royce4" class="status__royce status__royce--r"></li>
          <li id="pc${id}royce5" class="status__royce status__royce--r"></li>
          <li id="pc${id}royce6" class="status__royce status__royce--r"></li>
          <li id="pc${id}royce7" class="status__royce status__royce--r"></li>
        </ul>
      </div>
    `;
  }

  function createCharacterToken(character) {
    const id = escapeHTML(character.id);
    const hp = escapeHTML(character.hp);
    const maxHp = escapeHTML(character.max_hp);

    return `
      <div class="character" id="character${id}" data-hp="${hp}" data-max_hp="${maxHp}">
        <div class="character__bg"></div>
        <canvas id="canvas${id}" class="character__canvas" width="85" height="85"></canvas>
        <div class="character__icon" data-id="${id}">
          <img class="character__img" src="${characterImage(character)}" alt="">
        </div>
      </div>
    `;
  }

  function normalizeCharacters(rawCharacters) {
    if (Array.isArray(rawCharacters)) {
      return Object.fromEntries(rawCharacters.map((character) => [character.id, character]));
    }
    return rawCharacters || {};
  }

  function renderReplay(data) {
    const characters = normalizeCharacters(data.characters);
    const characterList = Object.values(characters);
    const statusField = document.getElementById("status-field");
    const battleField = document.getElementById("battle-field");
    const engages = Array.from({ length: 6 }, function () {
      return [];
    });

    statusField.innerHTML = characterList
      .filter((character) => character.has_pc === true || character.has_pc === 1)
      .map(createPcStatus)
      .join("");

    characterList.forEach((character) => {
      const engageIndex = Number.isInteger(character.default_engage) ? character.default_engage : 0;
      const safeIndex = Math.max(0, Math.min(5, engageIndex));
      engages[safeIndex].push(createCharacterToken(character));
    });

    battleField.innerHTML = engages
      .map((items, index) => `<div id="engage${index}" class="engage">${items.join("")}</div>`)
      .join("");

    window.chats = data.chats || [];
    window.characters = characters;
  }

  function selectedReplayPath() {
    const params = new URLSearchParams(window.location.search);
    const explicitDataPath = params.get("data");
    if (explicitDataPath) {
      return explicitDataPath;
    }

    const page = params.get("page");
    if (!page) {
      return "./data/replay.json";
    }

    return fetch("./data/pages.json")
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Failed to load pages.json: ${response.status}`);
        }
        return response.json();
      })
      .then((index) => {
        const item = (index.pages || []).find((candidate) => String(candidate.id) === String(page));
        if (!item) {
          throw new Error(`Unknown replay page: ${page}`);
        }
        return `./data/${item.file}`;
      });
  }

  window.replayDataReady = Promise.resolve(selectedReplayPath())
    .then((dataPath) => fetch(dataPath))
    .then((response) => {
      if (!response.ok) {
        throw new Error(`Failed to load replay data: ${response.status}`);
      }
      return response.json();
    })
    .then((data) => {
      renderReplay(data);
      return data;
    })
    .catch((error) => {
      console.error(error);
      window.chats = [];
      window.characters = {};
      document.getElementById("battle-field").innerHTML =
        '<div id="engage0" class="engage"></div><div id="engage1" class="engage"></div><div id="engage2" class="engage"></div><div id="engage3" class="engage"></div><div id="engage4" class="engage"></div><div id="engage5" class="engage"></div>';
    });
})();
