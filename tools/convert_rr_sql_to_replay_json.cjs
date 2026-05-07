const fs = require("fs");
const path = require("path");

function readText(filePath) {
  return fs.readFileSync(filePath, "utf8");
}

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function splitRows(valuesSql) {
  const rows = [];
  let depth = 0;
  let inString = false;
  let escaped = false;
  let start = -1;

  for (let index = 0; index < valuesSql.length; index += 1) {
    const char = valuesSql[index];

    if (inString) {
      if (escaped) {
        escaped = false;
        continue;
      }
      if (char === "\\") {
        escaped = true;
        continue;
      }
      if (char === "'") {
        if (valuesSql[index + 1] === "'") {
          index += 1;
          continue;
        }
        inString = false;
      }
      continue;
    }

    if (char === "'") {
      inString = true;
      continue;
    }
    if (char === "(") {
      if (depth === 0) {
        start = index + 1;
      }
      depth += 1;
      continue;
    }
    if (char === ")") {
      depth -= 1;
      if (depth === 0 && start >= 0) {
        rows.push(valuesSql.slice(start, index));
        start = -1;
      }
    }
  }

  return rows;
}

function parseRow(rowSql) {
  const values = [];
  let current = "";
  let inString = false;
  let escaped = false;

  for (let index = 0; index < rowSql.length; index += 1) {
    const char = rowSql[index];

    if (inString) {
      if (escaped) {
        current += decodeEscape(char);
        escaped = false;
        continue;
      }
      if (char === "\\") {
        escaped = true;
        continue;
      }
      if (char === "'") {
        if (rowSql[index + 1] === "'") {
          current += "'";
          index += 1;
          continue;
        }
        inString = false;
        continue;
      }
      current += char;
      continue;
    }

    if (char === "'") {
      inString = true;
      continue;
    }
    if (char === ",") {
      values.push(parseBareValue(current));
      current = "";
      continue;
    }
    current += char;
  }

  values.push(parseBareValue(current));
  return values;
}

function decodeEscape(char) {
  switch (char) {
    case "n":
      return "\n";
    case "r":
      return "\r";
    case "t":
      return "\t";
    case "0":
      return "\0";
    default:
      return char;
  }
}

function parseBareValue(value) {
  const trimmed = value.trim();
  if (/^null$/i.test(trimmed)) {
    return null;
  }
  if (/^-?\d+(?:\.\d+)?$/.test(trimmed)) {
    return Number(trimmed);
  }
  return trimmed;
}

function parseInserts(sql, tableName) {
  const rows = [];
  const insertPattern = new RegExp(
    `INSERT\\s+INTO\\s+\`?${tableName}\`?\\s*\\(([^)]*)\\)\\s+VALUES\\s*([\\s\\S]*?);`,
    "gi"
  );

  for (const match of sql.matchAll(insertPattern)) {
    const columns = Array.from(match[1].matchAll(/`([^`]+)`/g), (columnMatch) => columnMatch[1]);
    for (const rowSql of splitRows(match[2])) {
      const values = parseRow(rowSql);
      rows.push(Object.fromEntries(columns.map((column, index) => [column, values[index]])));
    }
  }

  return rows;
}

function byId(rows) {
  return Object.fromEntries(rows.map((row) => [String(row.id), row]));
}

function normalizeChat(chat, imagesById) {
  const image = imagesById[String(chat.img_id)] || {};
  return {
    id: chat.id,
    page_id: chat.page_id,
    tab: chat.tab,
    data_type: chat.data_type,
    name: chat.name,
    messColor: chat.messColor,
    message: chat.message,
    chat_index: chat.chat_index,
    img_id: chat.img_id,
    imageIdentifier: image.imageIdentifier || "none_icon",
    imageName: image.name || null,
  };
}

function normalizeCharacter(character, imagesById) {
  const image = imagesById[String(character.default_img)] || {};
  return {
    id: character.id,
    character_index: character.character_index,
    has_pc: character.has_pc,
    name: character.name,
    default_img: character.default_img,
    hp: character.hp,
    max_hp: character.max_hp,
    erosion: character.erosion,
    default_engage: character.default_engage,
    passive: character.passive,
    royce: character.royce,
    imageIdentifier: image.imageIdentifier || "none_icon",
    imageName: image.name || null,
  };
}

function safeSlug(value) {
  return String(value || "")
    .normalize("NFKC")
    .replace(/[\\/:*?"<>|#%&{}$!'@+`=]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

function main() {
  const sqlPath = process.argv[2];
  const outDir = process.argv[3];

  if (!sqlPath || !outDir) {
    console.error("Usage: node tools/convert_rr_sql_to_replay_json.cjs <rr.sql> <output-data-dir>");
    process.exit(1);
  }

  const sql = readText(sqlPath);
  const pages = parseInserts(sql, "pages").sort((a, b) => a.id - b.id);
  const imagesById = byId(parseInserts(sql, "imgs"));
  const allChats = parseInserts(sql, "chats")
    .filter((chat) => chat.has_deleted !== 1)
    .map((chat) => normalizeChat(chat, imagesById))
    .sort((a, b) => a.chat_index - b.chat_index || a.id - b.id);
  const characters = parseInserts(sql, "characters")
    .map((character) => normalizeCharacter(character, imagesById))
    .sort((a, b) => a.character_index - b.character_index || a.id - b.id);

  const pagesDir = path.join(outDir, "pages");
  ensureDir(pagesDir);

  const pageIndex = pages.map((page) => {
    const slug = safeSlug(page.title);
    const file = `pages/page-${page.id}${slug ? `-${slug}` : ""}.json`;
    const chats = allChats.filter((chat) => chat.page_id === page.id);
    const payload = {
      meta: {
        id: page.id,
        title: page.title,
        scenario: page.scenario,
        scene: page.scene,
        type: page.type,
        source: path.basename(sqlPath),
      },
      chats,
      characters: Object.fromEntries(characters.map((character) => [String(character.id), character])),
    };

    fs.writeFileSync(path.join(outDir, file), `${JSON.stringify(payload, null, 2)}\n`);

    return {
      id: page.id,
      title: page.title,
      scenario: page.scenario,
      scene: page.scene,
      type: page.type,
      chatCount: chats.length,
      file,
      url: `./index.html?page=${page.id}`,
    };
  });

  const indexPayload = {
    generatedFrom: path.basename(sqlPath),
    pageCount: pageIndex.length,
    pages: pageIndex,
  };
  fs.writeFileSync(path.join(outDir, "pages.json"), `${JSON.stringify(indexPayload, null, 2)}\n`);

  if (pageIndex[0]) {
    fs.copyFileSync(path.join(outDir, pageIndex[0].file), path.join(outDir, "replay.json"));
  } else {
    fs.writeFileSync(path.join(outDir, "replay.json"), `${JSON.stringify({ chats: [], characters: {} }, null, 2)}\n`);
  }

  console.log(`Generated ${pageIndex.length} page JSON file(s).`);
  for (const page of pageIndex) {
    console.log(`- page=${page.id} ${page.title} chats=${page.chatCount} file=${page.file}`);
  }
}

main();
