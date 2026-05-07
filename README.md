# RR Static Player

This is a static extraction of the replay player from `rr/src/jst`.

## Runtime Entry

- Open `index.html` through a local web server.
- The player loads replay data from `data/replay.json`.
- No PHP, MySQL, upload, or edit API code is included.

## Data Shape

`data/replay.json` should contain:

```json
{
  "chats": [
    {
      "id": 1,
      "name": "キャラクター名",
      "message": "本文",
      "imageIdentifier": "image-file-name-without-extension",
      "data_type": "chat"
    }
  ],
  "characters": {
    "1": {
      "id": 1,
      "name": "キャラクター名",
      "hp": 20,
      "max_hp": 30,
      "erosion": 45,
      "imageIdentifier": "image-file-name-without-extension",
      "has_pc": true,
      "default_engage": 0
    }
  }
}
```

`data_type` values used by the original player:

- `chat`: normal message
- `dice`: dice-roll presentation
- anything else: system command message

System command text can update status when it matches the original notation, for example `HP: ...＞12`, `侵蝕率: ...＞80`, `音楽: ...＞10001`, or `効果音: ...＞10200`.

## Optional Conversion

If you still have a Udonarium `chat.xml`, convert it directly to JSON:

```powershell
python .\tools\convert_chat_xml_to_replay_json.py .\chat.xml -o .\data\replay.json
```

The converter fills `chats`. Character status data still needs to be added to `characters`, because the old PHP version read that from MySQL rather than from `chat.xml`.
