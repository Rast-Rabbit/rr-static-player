//$(function(){})の外で記述することで、関数をグローバルにして取得・比較しやすくする。
var isMessageLocked = false;
let isRollDice = false;
var diceRollAudio = new Audio("./sound/10100.mp3"); // 事前にロード
let currentMessageIndex = 0;
let currentChat;
let currentName;
let currentMessage;
let bgmAudio = null;
let seAudio = null;
let isStart = false;

const colorPoints = [
  { value: 1, color: "hsl(148, 47%, 48%)", nextColor: "hsl(66, 64%, 47%)" }, // Br12~10
  { value: 100, color: "hsl(49, 95%, 58%)", nextColor: "hsl(35, 100%, 60%)" }, //Br8~6
  { value: 160, color: "hsl(16, 94%, 65%)", nextColor: "hsl(358, 80%, 68%)" }, //Br4~2
  { value: 220, color: "hsl(337, 52%, 60%)", nextColor: "hsl(293, 27%, 52%)" }, //Br24~22
  { value: 360, color: "hsl(240, 34%, 59%)", nextColor: "hsl(0, 0%, 80%)" }, //BR20~
];

function escapeHTML(text) {
  return text.replace(/[&<>"']/g, function (match) {
    switch (match) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      case "'":
        return "&#039;";
    }
  });
}

/*------------------------

-------------------------*/

$(async function () {
  if (window.replayDataReady) {
    await window.replayDataReady;
  }
  //涙のごり押し作戦
  $("#pc3royce1").removeClass("status__royce--d");
  $("#pc3royce1").addClass("status__royce--r");
  $("#pc3royce2").removeClass("status__royce--r");
  $("#pc3royce2").addClass("status__royce--t");
  $("#pc2royce3").removeClass("status__royce--r");
  $("#pc2royce3").addClass("status__royce--t");
  $("#pc1royce5").removeClass("status__royce--r");
  $("#pc1royce5").addClass("status__royce--t");

  /*---------------------------------------------------------------------------------
キークリック確認
----------------------------------------------------------------------------------*/

  //ログ表示
  $("#chat__btn--log").on("click", function () {
    $(".backlog").removeClass("hidden"); // バックログを表示
    $(".backlog-close").removeClass("hidden"); // バックログを表示
    setTimeout(function () {
      // レンダリングが完了するのを待ってからスクロール位置を設定
      var backlog = document.querySelector(".backlog");
      backlog.scrollTop = backlog.scrollHeight;
    }, 0); // 非常に短い遅延であれば、0ミリ秒でも十分です
    updateBacklog();
    isMessageLocked = true;
  });

  //ログ非表示
  $(".backlog-close").on("click", function () {
    isMessageLocked = false;
    $(".backlog").toggleClass("hidden");
    $(".backlog-close").addClass("hidden"); // バックログを表示
    $(".start").addClass("hidden");
  });

  $("#current-img, .start").on("click", function () {
    if (!isStart) {
      $(".start").addClass("hidden");
    }
    if (!isMessageLocked) {
      isMessageLocked = true;
      loadNextMessage();
    } else {
      //メッセージ進行中かつ、ダイスロール中なら
      $(".chat__text--dice-result").removeClass("hidden");
      isMessageLocked = false;
    }
  });

  $(document).keydown(function (event) {
    if (event.which === 90) {
      // Zキーのキーコードは9
      if (!isStart) {
        $(".start").addClass("hidden");
      }
      0;
      if (!isMessageLocked) {
        isMessageLocked = true;
        loadNextMessage();
      } else {
        //メッセージ進行中かつ、ダイスロール中なら
        $(".chat__text--dice-result").removeClass("hidden");
        isMessageLocked = false;
      }
    }
  });

  function findCharacter(nameText) {
    if (!nameText) {
      return undefined; // 名前が見つからない場合はundefinedを返す
    }
    let match = nameText.match(/<BCDice：(.+?)>/);
    let cleanName = match ? match[1] : nameText;

    for (var id in characters) {
      if (characters[id].name === cleanName) {
        return characters[id];
      }
    }

    return undefined; // 名前が見つからない場合はundefinedを返す
  }

  //自動文字送り
  let isAutoKeyDownActive = false; // 自動キーダウンがアクティブかどうかのフラグ
  let autoKeyDownInterval;
  let interval = 1000; // キーダウンイベントの間隔（ミリ秒）



  /*---------------------------------------------------------------------------------
　オートキークリック時処理。
　AUTOボタンに--is-pushedをトグルし、一定間隔でＺをキーダウンする。
----------------------------------------------------------------------------------*/

  function toggleAutoKeyDown() {
    if (!isAutoKeyDownActive) {
      // 自動キーダウンを開始
      isAutoKeyDownActive = true;
      autoKeyDownInterval = setInterval(function () {
        $(document).trigger(jQuery.Event("keydown", { keyCode: 90 })); // ここではキーコード90を例としています
      }, interval);
    } else {
      // 自動キーダウンを停止
      isAutoKeyDownActive = false;
      clearInterval(autoKeyDownInterval);
    }
  }

  // ボタンクリック時に自動キーダウンの状態を切り替える
  $("#chat__btn--auto").click(toggleAutoKeyDown);

  // スライダーで間隔を変更する場合
  $("#menu__autoplay-speed").on("input change", function () {
    interval = $(this).val();
  });

  /*---------------------------------------------------------------------------------
チャット送り系処理
----------------------------------------------------------------------------------*/

  /*-------
呼び出すと次のメッセージを確認し、対応する関数を起動
--------*/

  function loadNextMessage() {
    if (currentMessageIndex >= chats.length) {
      return; // 全てのメッセージを表示した場合は何もしない
    }
    currentChat = chats[currentMessageIndex];
    currentMessageIndex++;
    currentName = escapeHTML(currentChat.name);
    currentMessage = escapeHTML(currentChat.message);
    currentMessage = currentMessage.replace(/\n/g, "<br>");

    // 正規表現による置換形式を指定。
    const patterns = {
      "\\|([^|《》]+)《([^《》]+)》": "<ruby>$1<rt>$2</rt></ruby>",
      "\\*\\*(.+?)\\*\\*": "<strong>$1</strong>",
      "!(.+?)\\{(.*?)\\}": '<span class="tooltip" data-text="$2">$1</span>',
      "《([^》]+)》\\(Lv:(\\d+)[^)]+\\)": '<span class="" >《$1》$2</span>',
    };

    for (const [pattern, replacement] of Object.entries(patterns)) {
      const regex = new RegExp(pattern, "gu");
      currentMessage = currentMessage.replace(regex, replacement);
    }

    if (currentChat.data_type == "chat") {
      if (isRollDice) {
        //ダイスの奴消す
        $(".chat--dice").remove();
        isRollDice = false;
      }

      isMessageLocked = false;
      showNextMessage();
    } else if (currentChat.data_type == "dice") {
      rollCurrentChat();
    } else {
      handleCurrentMessage();
    }
  }

  /*-------------------
メッセージ表示
--------------------*/
  function showNextMessage() {
    // JSONをオブジェクトに変換
    let chatHtml = `
    <div class="chat chat--log" data-type="chat">
        <img class="chat__img" src="./image/characters/${currentChat.imageIdentifier}.webp" alt="">
        <h5 class="chat__name">${currentName}</h5>
        <p class="chat__text">${currentMessage}</p>
    </div>
  `;
    playAudio("se", 10200);
    // メッセージウィンドウとバックログに追加
    $("#current-name").html(currentName);
    $("#current-text").html(currentMessage);
    $("#current-img").attr(
      "src",
      "./image/characters/" + currentChat.imageIdentifier + ".webp"
    );
    $(".backlog").append(chatHtml);
  }

  /*-------------------
system処理
--------------------*/
  function handleCurrentMessage() {
    let updatesStatus = getMatchStatus(currentChat.message);

    updatesStatus.forEach((update) => {
      //命令文に指定があればそれを使い、ないならばチャットの名前を使う。
      console.log("キャラ名" + update.character);
      let targetCharacter = findCharacter(update.character);
      if (!targetCharacter) {
        targetCharacter = findCharacter(currentChat.name);
      }
      if (!targetCharacter) {
        console.log("キャラクターが見つかりませんでした。");
        return; // 次のupdateへ
      }
      console.log("対象キャラクター: ", currentChat.name);
      console.log("対象キャラクター: ", targetCharacter);
      console.log("対象ステータス: ", update.status);
      console.log("改変後数値: ", update.value);

      ChangeCharacterStatus(targetCharacter, update.status, update.value);
    });
    if (!isRollDice) {
      loadNextMessage();
    }
  }

  //targetはcharacter+idの文字列。statusは変更したいステ、valueは新しい値
  function ChangeCharacterStatus(target, status, newValue) {
    const targetId = target.id;
    switch (status) {
      case "HP":
      case "hp":
        let startHp = target.hp;
        let endHp = newValue;
        let canvasId = "canvas" + targetId;
        animateCanvas(canvasId, startHp, endHp, target.max_hp);
        target.hp = endHp;
        let targetPcHp = "#hit-point-pc" + targetId;
        $(targetPcHp).html(endHp);
        if (startHp <= endHp) {
          playAudio("se", 11200);
        } else {
        }
        break;

      case "侵蝕率":
      case "erosion":
        let $targetIcon = $(`.character__icon[data-id="${targetId}"]`);
        updateBackgroundColor($targetIcon, newValue);
        target.erosion = newValue;
        let targetPcErosion = "#erosion-pc" + targetId;
        $(targetPcErosion).html(newValue);
        break;

      case "昇華":
        let targetRoyceId = "#pc" + target.id + "royce" + newValue;
        $(targetRoyceId).addClass("status__royce--animate");
        break;

        break;

      case "エンゲージ":
        const targetCharacter = "#character" + target.id;
        const targetEngage = "#engage" + newValue;
        if (newValue === 0) {
          playAudio("se", 11100);
        }
        console.log(targetCharacter + targetEngage);
        $(targetCharacter).fadeOut("slow", function () {
          // このコールバック関数はフェードアウトが完了した後に実行されます。
          $(targetEngage).append($(this)); // 'this'はフェードアウトされた要素を参照します。
          $(this).fadeIn("slow"); // 必要であれば、移動後にフェードインさせることもできます。
        });
        break;

      case "音楽":
        playAudio("bgm", newValue);
        break;
      case "効果音":
        playAudio("se", newValue);
        break;
      default:
        console.log(`Sorry, we are out of ${status}.`);
    }
  }

  //ステータスを修正する指示を拾う。帰り値は配列。
  function getMatchStatus(text) {
    let updates = [];
    //
    let regex = /(?:\[(.+?)\])?([^\]:]+):.*?＞+(\d+)/gu;

    let match;
    while ((match = regex.exec(text)) !== null) {
      updates.push({
        character: match[1], //[]の中身の文字列(あれば)
        status: match[2].trim(), //:でも]でも␣でもないところから:までの文字列
        value: parseInt(match[3]), //＞の右の数列
      });
    }
    return updates;
  }

  /*-------------------------
menu操作
----------------------------*/

  function updateBacklog() {
    var backlog = document.querySelector(".backlog");
    backlog.scrollTop = backlog.scrollHeight;
  }

  $(".status__royce").on("animationend", function () {
    $(this).removeClass("status__royce--animate");
    $(this).removeClass("status__royce--r");
    $(this).removeClass("status__royce--t");
  });

  /*-------------------------
ダイス振ります
----------------------------*/
  // オーディオが終了したらトリガーされるイベントリスナー
  diceRollAudio.onended = function () {
    // オーディオが終了した後に行いたい処理
    console.log("オーディオが終了しました。");
    isMessageLocked = false;
    $(".chat__text--dice-result").removeClass("hidden");
  };

  function rollCurrentChat() {
    console.log("name" + currentChat.name);
    //ダイス以降全文にマッチ
    let pattern1 = /(\d+\[.*$)/gu;
    currentMessage = currentMessage.replace(
      pattern1,
      '<span class="chat__text--dice-result  hidden">$1</span>'
    );

    //最後の数字にのみマッチ
    let pattern2 = /(\d+)(?=[^\d]*$)/gu;
    currentMessage = currentMessage.replace(
      pattern2,
      '<span class="chat__text--dice-total"><b>$1</b></span>'
    );

    // メッセージウィンドウとバックログに追加
    let diceLogHtml = `

<div class="chat chat--dice-log" >
    <img class="chat__img" src="./image/characters/${currentChat.imageIdentifier}.webp" alt="">
    <h5 class="chat__name chat__name--dice">${currentName}</h5>
    <div class="chat__btns">
    </div>
    <p class="chat__text chat__text--dice" data-id="${currentChat.id}">${currentMessage}</p>
</div>
`;
    $(".backlog").append(diceLogHtml);

    if (!isRollDice) {
      let diceHtml = `
      <div class="chat chat--dice" data-type="dice">
          <img class="chat__img" src="./image/characters/${currentChat.imageIdentifier}.webp" alt="">
          <h5 class="chat__name chat__name--dice">${currentName}</h5>
          <div class="chat__btns">
          </div>
          <p class="chat__text chat__text--dice" data-id="${currentChat.id}">${currentMessage}</p>
      </div>
    `;
      $(".message-window").append(diceHtml);
      isRollDice = true;
    } else {
      $(".chat__name--dice").html(currentName);
      $(".chat__text--dice").html(currentMessage);
    }
    // いまdice音が鳴ってないなら、鳴らす。
    if (!diceRollAudio.paused && !diceRollAudio.ended) {
    } else {
      diceRollAudio.play();
    }
    handleCurrentMessage();
  }

  /*---------------------------------------------------------------------------------
音楽変更関数
----------------------------------------------------------------------------------*/

let bgmAudio; // BGM用のAudioオブジェクト

// BGMの音量を更新する
function updateBgmVolume() {
  if (bgmAudio) {
    bgmAudio.volume = document.getElementById("bgmVolume").value;
  }
}

document.getElementById("bgmVolume").onchange = function() {
  updateBgmVolume();
};


// 音声を再生する
function playAudio(type, id) {
  const src = "./sound/" + id + ".mp3";

  if (type === "se") {
    // 効果音の再生
    let seAudio = new Audio(src);
    seAudio.volume = document.getElementById("seVolume").value;
    seAudio.play();
  } else if (type === "bgm") {
    // BGMの再生
    if (bgmAudio) {
      let currentVolume = document.getElementById("bgmVolume").value; // スライダーから現在の音量を取得
      let fadeOutInterval = setInterval(() => {
        if (currentVolume > 0) {
          currentVolume -= 0.01;
          bgmAudio.volume = currentVolume;
        } else {
          clearInterval(fadeOutInterval);
          bgmAudio.pause();
          bgmAudio = new Audio(src);
          bgmAudio.loop = true;
          bgmAudio.volume = document.getElementById("bgmVolume").value; // スライダーから音量を取得して設定
          bgmAudio.play();
        }
      }, 10);
    } else {
      bgmAudio = new Audio(src);
      bgmAudio.loop = true;
      bgmAudio.volume = document.getElementById("bgmVolume").value; // スライダーから音量を取得して設定
      bgmAudio.play();
    }
  }
}

  /*---------------------------------------------------------------------------------
ツールチップ
----------------------------------------------------------------------------------*/

  /*---------------------------------------------------------------------------------
ＨＰ管理
----------------------------------------------------------------------------------*/

  function animateCanvas(canvasId, startHp, endHp, maxHp) {
    // maxHpが0の場合、処理を中断し警告を出す
    if (maxHp === 0) {
      console.warn("maxHp is 0. Cannot animate canvas.");
      return;
    }
    // スタートアングルとエンドアングルの計算
    let startAngle = (startHp / maxHp) * 360;
    let endAngle = (endHp / maxHp) * 360;

    var canvas = document.getElementById(canvasId);
    var ctx = canvas.getContext("2d");
    var duration = 2000; // アニメーションの持続時間（ミリ秒）
    var startTime = Date.now(); // アニメーション開始時刻
    var diffAngle = endAngle - startAngle; // 角度の変化量
    let gageColor = "#66BB6A";

    function easeOutCubic(t) {
      return --t * t * t + 1;
    }

    var interval = setInterval(function () {
      var currentTime = Date.now();
      var timeElapsed = currentTime - startTime;
      var progress = timeElapsed / duration;

      if (progress > 1) progress = 1; // アニメーション終了を制限

      var easedProgress = easeOutCubic(progress); // イージング適用
      var currentAngle = startAngle + diffAngle * easedProgress;

      // HPが1/3以下であるかのチェック（現在の角度が120度以下）
      gageColor = currentAngle <= 120 ? "#FF0000" : "#66BB6A";

      var radian = (currentAngle * Math.PI) / 180;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.beginPath();
      ctx.arc(
        canvas.width / 2,
        canvas.height / 2,
        canvas.width / 2,
        0,
        radian,
        false
      );
      ctx.lineTo(canvas.width / 2, canvas.height / 2);
      ctx.fillStyle = gageColor;
      ctx.fill();

      if (progress === 1) {
        clearInterval(interval);
      }
    }, 10);
  }

  /*---------------------------------------------------------------------------------
侵蝕率背景色
----------------------------------------------------------------------------------*/
  function calculateColorForValue(value) {
    for (let i = 0; i < colorPoints.length - 1; i++) {
      if (value >= colorPoints[i].value && value < colorPoints[i + 1].value) {
        // 現在の色と次の色の間で補完
        const startColor = parseHSL(colorPoints[i].color);
        const endColor = parseHSL(colorPoints[i].nextColor);

        const range = colorPoints[i + 1].value - colorPoints[i].value;
        const rangeProgress = (value - colorPoints[i].value) / range;

        const interpolatedColor = {
          h: interpolateHue(startColor.h, endColor.h, rangeProgress),
          s: interpolate(startColor.s, endColor.s, rangeProgress),
          l: interpolate(startColor.l, endColor.l, rangeProgress),
        };

        return `hsl(${interpolatedColor.h}, ${interpolatedColor.s}%, ${interpolatedColor.l}%)`;
      }
    }
    return "hsl(0, 0%, 50%)"; // 灰色
  }

  function parseHSL(hslStr) {
    const [h, s, l] = hslStr.match(/\d+/g).map(Number);
    return { h, s, l };
  }

  function interpolateHue(start, end, progress) {
    // 色相が0度近くでラップアラウンドする場合の調整
    if (start > end) {
      if (start - end > 180) {
        end += 360;
      }
    } else {
      if (end - start > 180) {
        start += 360;
      }
    }

    let hue = start + (end - start) * progress;
    return hue % 360;
  }

  function interpolate(start, end, progress) {
    return start + (end - start) * progress;
  }

  function updateBackgroundColor(target, value) {
    const color = calculateColorForValue(value);
    target.css("background", `linear-gradient(white, ${color})`);
  }

  /*---------------------------------------------------------------------------------
モーダル系
----------------------------------------------------------------------------------*/
  $("#chat__btn--ic").on("click", function () {
    $(".modal").toggleClass("hidden");
    $("#modal-ic").toggleClass("hidden");
    isMessageLocked = true;
  });

  $(".menu__btn").on("click", function () {
    $(".modal").toggleClass("hidden");
    $("#modal-config").toggleClass("hidden");
    isMessageLocked = true;
  });

  $(document).on("click", ".modal", function () {
    $(".modal").addClass("hidden");
    $("#modal-info").addClass("hidden");
    $("#modal-ic").addClass("hidden");
    $("#modal-config").addClass("hidden");
    isMessageLocked = false;
  });

  // モーダル内の要素がクリックされたときのイベント伝播を停止
  $(".modal__content").on("click", function (event) {
    event.stopPropagation();
  });

  $(document).on("click", ".tooltip", function () {
    var dataText = $(this).data("text"); // data-text属性の値を取得
    var text = $(this).html(); // spanタグのテキスト内容を取得

    $("#modal-info .modal__text").html(dataText); // .modal__textにdata-textの内容を設定
    $("#modal-info .modal__title").html(text); // .modal__titleにspanタグのテキストを設定

    $(".modal").removeClass("hidden"); // モーダルを表示
    $("#modal-info").removeClass("hidden"); // モーダルを表示
  });

  $("#ic-submit").on("click", function (event) {
    event.preventDefault(); // フォームのデフォルトの送信を防止

    console.log("Static player: IC submission is disabled.", {
      name: $(".modal__ic-text").val(),
      message: $(".modal__ic-area").val(),
    });
  });

  /*---------------------------------------------------------------------------------
初期化処理
----------------------------------------------------------------------------------*/
  $(".character__icon").each(function () {
    var characterId = $(this).data("id");
    var characterData = characters[characterId];
    updateBackgroundColor($(this), characterData.erosion);
  });

  //読み込み時にＨＰ編集
  $(".character__canvas").each(function () {
    var canvas = $(this);
    var canvasId = canvas.attr("id");

    // 親要素 (.character) を取得
    var characterDiv = canvas.closest(".character");

    // data-max_hp と data-hp 属性の値を取得
    var maxHp = characterDiv.data("max_hp");
    var startHp = characterDiv.data("max_hp"); // ここでは startHp と endHp は同じ値を使用
    var endHp = characterDiv.data("hp");

    // animateCanvas 関数を呼び出す
    animateCanvas(canvasId, startHp, endHp, maxHp);
  });

  /*---------------------------------------------------------------------------------
END ROAD
----------------------------------------------------------------------------------*/
});
