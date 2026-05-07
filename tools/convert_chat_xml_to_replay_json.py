import argparse
import json
import re
import xml.etree.ElementTree as ET


def convert_chat_xml(xml_file_path, page_id=1):
    tree = ET.parse(xml_file_path)
    root = tree.getroot()
    chats = []

    for chat_tab in root.findall(".//chat-tab"):
        tab_name = chat_tab.get("name")

        for chat in chat_tab.findall(".//chat"):
            from_attr = chat.get("from")
            if from_attr == "System":
                data_type = "system"
            elif from_attr == "System-BCDice":
                data_type = "dice"
            else:
                data_type = "chat"

            name = chat.get("name") or ""
            if "<BCDice：" in name:
                name = re.sub(r"<BCDice：|>", "", name)

            message = chat.text or ""
            image_identifier = chat.get("imageIdentifier") or "undefined"

            chats.append(
                {
                    "page_id": page_id,
                    "tab": tab_name,
                    "data_type": data_type,
                    "name": name,
                    "message": message,
                    "timestamp": chat.get("timestamp") or "",
                    "imageIdentifier": image_identifier,
                }
            )

    chats.sort(key=lambda item: item["timestamp"])
    for index, chat in enumerate(chats, start=1):
        chat["id"] = index
        chat.pop("timestamp", None)

    return {"chats": chats, "characters": {}}


def main():
    parser = argparse.ArgumentParser(
        description="Convert a Udonarium chat.xml file into static replay.json."
    )
    parser.add_argument("xml_file", help="Path to chat.xml")
    parser.add_argument(
        "-o",
        "--output",
        default="data/replay.json",
        help="Output JSON path. Defaults to data/replay.json",
    )
    parser.add_argument("--page-id", type=int, default=1)
    args = parser.parse_args()

    data = convert_chat_xml(args.xml_file, args.page_id)
    with open(args.output, "w", encoding="utf-8") as file:
        json.dump(data, file, ensure_ascii=False, indent=2)
        file.write("\n")


if __name__ == "__main__":
    main()
