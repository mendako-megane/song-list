import { useState, useEffect } from "react";
import { songs as allSongs } from "./data/songs";
import "./App.css";

import SongModal from "./SongModal.jsx";

const searchModes = [  "タイトル",  "作詞者","作曲者","編曲者","歌詞","収録","披露","ユニット","タイアップ","セトリ","時間",];

const MIN_ALLOWED_SEC = 1 * 60 + 30; // 1:30（90秒）
const MAX_ALLOWED_SEC = 6 * 60 + 30; // 6:30（390秒）

const MINUTES = Array.from({ length: 10 }, (_, i) => i); // 0〜9分
const SECONDS = Array.from({ length: 12 }, (_, i) => i * 5); // 00, 05, 10 ... 55秒（5秒刻み）

// 分の選択に応じたデフォルト秒数を返す（1分・6分は30秒、未選択・2〜5分は0秒）
const getDefaultSecForMinute = (minStr) => {
  if (minStr === "1" || minStr === "6") {
    return "30";
  }
  return "0";
};

// "4:12"（分:秒）や "1:02:10"（時:分:秒）を合計秒数に変換するヘルパー
const parseTimeToSeconds = (timeStr) => {
  if (!timeStr || typeof timeStr !== "string") return null;

  const parts = timeStr.trim().split(":").map(Number);
  if (parts.length < 2 || parts.some((n) => Number.isNaN(n) || n < 0)) {
    return null;
  }

  return parts.reduce((acc, n) => acc * 60 + n, 0);
};

// 分・秒の文字列から合計秒数を計算（分が未選択なら null）
const buildSecondsFromMinSec = (minStr, secStr) => {
  if (minStr === "") return null;

  const m = Number(minStr);
  const s = secStr !== "" ? Number(secStr) : Number(getDefaultSecForMinute(minStr));

  if (Number.isNaN(m) || Number.isNaN(s) || m < 0 || s < 0) return null;
  return m * 60 + s;
};

// 分・秒それぞれの小さなプルダウン群
function MinSecSelectGroup({
  label,
  minVal,
  secVal,
  onChangeMin,
  onChangeSec,
  minLimitSec,
  isEndPicker = false,
}) {
  const baseMinSec =
    minLimitSec !== null && minLimitSec !== undefined
      ? Math.max(MIN_ALLOWED_SEC, isEndPicker ? minLimitSec + 1 : minLimitSec)
      : MIN_ALLOWED_SEC;

  const isSecAllowed = (m, s) => {
    const totalSec = m * 60 + s;
    if (totalSec > MAX_ALLOWED_SEC) return false;
    if (isEndPicker) {
      return totalSec >= baseMinSec;
    }
    return totalSec >= MIN_ALLOWED_SEC;
  };

  const availableMinutes = MINUTES.filter((m) =>
    SECONDS.some((s) => isSecAllowed(m, s))
  );

  // 分が未選択のときは 00 秒をデフォルト表示できるよう全5秒刻みを用意
  const availableSeconds =
    minVal === ""
      ? SECONDS
      : SECONDS.filter((s) => isSecAllowed(Number(minVal), s));

  useEffect(() => {
    if (minVal === "") {
      if (secVal !== "0") {
        onChangeSec("0");
      }
      return;
    }

    if (availableSeconds.length === 0) return;

    const currentSecNum = Number(secVal);
    if (!availableSeconds.includes(currentSecNum)) {
      const preferredSec = Number(getDefaultSecForMinute(minVal));
      if (availableSeconds.includes(preferredSec)) {
        onChangeSec(String(preferredSec));
      } else {
        onChangeSec(String(availableSeconds[0]));
      }
    }
  }, [minVal, minLimitSec, secVal, availableSeconds, onChangeSec]);

  return (
    <div
      className="min-sec-group"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "0.2rem",
        fontSize: "0.8rem",
        flex: "0 0 auto",
      }}
    >
      <select
        aria-label={`${label}（分）`}
        value={minVal}
        onChange={(e) => onChangeMin(e.target.value)}
        style={{ width: "48px", flex: "0 0 auto" }}
      >
        <option value="">--</option>
        {availableMinutes.map((m) => (
          <option key={m} value={String(m)}>
            {m}
          </option>
        ))}
      </select>
      <span>分</span>

      <select
        aria-label={`${label}（秒）`}
        value={secVal}
        onChange={(e) => onChangeSec(e.target.value)}
        style={{ width: "52px", flex: "0 0 auto" }}
      >
        {availableSeconds.map((s) => (
          <option key={s} value={String(s)}>
            {String(s).padStart(2, "0")}
          </option>
        ))}
      </select>
      <span>秒</span>
    </div>
  );
}

// 時間検索のリセット用ボタン（形・大きさは標準のまま、色のみ薄橙系統）
function TimeClearButton({ onClick }) {
  const [hovered, setHovered] = useState(false);

  return (
    <button
      type="button"
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        backgroundColor: hovered ? "#ffedd5" : "#FFC81B",
        color: "#000000",
        borderColor: hovered ? "#D1A400" : "#D1A400",
        borderStyle: "solid",
        borderWidth: "1px",
        flex: "0 0 auto",
      }}
    >
      クリア
    </button>
  );
}

export default function App() {
  const [search, setSearch] = useState("");
  const [searchMode, setSearchMode] = useState("タイトル");
  const [sortOption, setSortOption] = useState("name_asc");
  const [selectedSong, setSelectedSong] = useState(null); // 選択された楽曲の情報を保持
  const [isModalOpen, setIsModalOpen] = useState(false); // モーダルが開いているかどうかの状態

  const [selectedPerformanceType, setSelectedPerformanceType] = useState("");

  // 時間検索（分・秒プルダウン用）
  const [startMin, setStartMin] = useState("");
  const [startSec, setStartSec] = useState("0");
  const [endMin, setEndMin] = useState("");
  const [endSec, setEndSec] = useState("0");

  useEffect(() => {
    setSearch(""); // 検索方法変更でリセット
    setSelectedPerformanceType(""); // 公演の種類もリセット
    setStartMin(""); // 時間検索の範囲もリセット
    setStartSec("0");
    setEndMin("");
    setEndSec("0");
  }, [searchMode]);

  useEffect(() => {
    setSearch("");
  }, [selectedPerformanceType]);

  const albums = [
    "ええじゃないか","ええじゃないか[初回盤]","ええじゃないか[MY BEST CD盤]","ええじゃないか[通常盤]",
    "go WEST よーいドン！","go WEST よーいドン！[初回盤]","go WEST よーいドン！[通常盤]",
    "ジパング・おおきに大作戦/夢を抱きしめて","ジパング・おおきに大作戦/夢を抱きしめて[初回A]","ジパング・おおきに大作戦/夢を抱きしめて[初回B]","ジパング・おおきに大作戦/夢を抱きしめて[初回C]","ジパング・おおきに大作戦/夢を抱きしめて[通常盤]",
    "ズンドコ パラダイス","ズンドコ パラダイス[初回A]","ズンドコ パラダイス[初回B]","ズンドコ パラダイス[通常盤]",
    "パリピポ","パリピポ[初回盤]","パリピポ[通常盤]",
    "バリ ハピ","バリ ハピ[初回A]","バリ ハピ[初回B]","バリ ハピ[通常盤]",
    "ラッキィィィィィィィ7","ラッキィィィィィィィ7[初回盤]","ラッキィィィィィィィ7[通常盤]",
    "逆転Winner","逆転Winner[初回A]","逆転Winner[初回B]","逆転Winner[通常盤]",
    "人生は素晴らしい","人生は素晴らしい[初回A]","人生は素晴らしい[初回B]","人生は素晴らしい[通常盤]",
    "なうぇすと","なうぇすと[初回盤]","なうぇすと[通常盤]",
    "おーさか☆愛・EYE・哀/Ya! Hot! Hot!","おーさか☆愛・EYE・哀/Ya! Hot! Hot![初回A]","おーさか☆愛・EYE・哀/Ya! Hot! Hot![初回B]","おーさか☆愛・EYE・哀/Ya! Hot! Hot![通常盤]",
    "僕ら今日も生きている/考えるな、燃えろ!!","僕ら今日も生きている/考えるな、燃えろ!![初回A]","僕ら今日も生きている/考えるな、燃えろ!![初回B]","僕ら今日も生きている/考えるな、燃えろ!![通常盤]",
    "WESTival","WESTival[初回盤]","WESTival[通常盤]",
    "プリンシパルの君へ/ドラゴンドッグ","プリンシパルの君へ/ドラゴンドッグ[初回A]","プリンシパルの君へ/ドラゴンドッグ[初回B]","プリンシパルの君へ/ドラゴンドッグ[通常盤]",
    "スタートダッシュ!","スタートダッシュ![初回A]","スタートダッシュ![初回B]","スタートダッシュ![通常盤]",
    "WESTV！","WESTV！[初回盤]","WESTV！[通常盤]",
    "ホメチギリスト/傷だらけの愛","ホメチギリスト/傷だらけの愛[初回A]","ホメチギリスト/傷だらけの愛[初回B]","ホメチギリスト/傷だらけの愛[通常盤]",
    "アメノチハレ","アメノチハレ[初回A]","アメノチハレ[初回B]","アメノチハレ[通常盤]",
    "Big Shot!!","Big Shot!![初回A]","Big Shot!![初回B]","Big Shot!![通常盤]",
    "W trouble","W trouble[初回A]","W trouble[初回B]","W trouble[通常盤]","W trouble[通販盤]",
    "証拠","証拠[初回A]","証拠[初回B]","証拠[通常盤]",
    "週刊うまくいく曜日","週刊うまくいく曜日[初回A]","週刊うまくいく曜日[初回B]","週刊うまくいく曜日[通常盤]",
    "rainboW","rainboW[初回A]","rainboW[初回B]","rainboW[通常盤]","rainboW[通販盤]",
    "サムシング・ニュー","サムシング・ニュー[初回A]","サムシング・ニュー[初回B]","サムシング・ニュー[通常盤]",
    "でっかい愛/喜努愛楽","でっかい愛/喜努愛楽[初回A]","でっかい愛/喜努愛楽[初回B]","でっかい愛/喜努愛楽[通常盤]",
    "黎明/進むしかねぇ","黎明/進むしかねぇ[初回A]","黎明/進むしかねぇ[初回B]","黎明/進むしかねぇ[通常盤]",
    "Mixed Juice","Mixed Juice[初回A]","Mixed Juice[初回B]","Mixed Juice[通常盤]",
    "星の雨","星の雨[初回A]","星の雨[初回B]","星の雨[通常盤]","星の雨[通販盤]",
    "POWER","POWER[初回A]","POWER[初回B]","POWER[通常盤]","POWER[通販盤]",
    "しあわせの花","しあわせの花[初回A]","しあわせの花[初回B]","しあわせの花[通常盤]","しあわせの花[通販盤]",
    "絶体絶命 / Beautiful / AS ONE","絶体絶命 / Beautiful / AS ONE[初回A]","絶体絶命 / Beautiful / AS ONE[初回B]","絶体絶命 / Beautiful / AS ONE[初回C]","絶体絶命 / Beautiful / AS ONE[通常盤]",
    "AWARD","AWARD[初回A]","AWARD[初回B]","AWARD[通常盤]",
    "ハート / FATE","ハート / FATE[初回A]","ハート / FATE[初回B]","ハート / FATE[通常盤]","ハート / FATE[通販盤]",
    "まぁいっか！","まぁいっか！[初回A]","まぁいっか！[初回B]","まぁいっか！[通常盤]",
    "A.H.O. -Audio Hang Out-","A.H.O. -Audio Hang Out-[初回A]","A.H.O. -Audio Hang Out-[初回B]","A.H.O. -Audio Hang Out-[通常盤]",
    "ウェッサイソウル！ / BIG LOVE SONG","ウェッサイソウル！ / BIG LOVE SONG[初回A]","ウェッサイソウル！ / BIG LOVE SONG[初回B]","ウェッサイソウル！ / BIG LOVE SONG[通常盤]",
    "愛執[DIGITAL]",
    "唯一無二","唯一無二[初回A]","唯一無二[初回B]","唯一無二[通常盤]",
    "G.O.D[DIGITAL]",
    "INPUT⇄OUTPUT","INPUT⇄OUTPUT[初回A]","INPUT⇄OUTPUT[初回B]","INPUT⇄OUTPUT[通常盤]",
  ];

  const performanceCategories = {
    "ライブ":[
      "なにわともあれ、ほんまにありがとう！",
      "一発めぇぇぇぇぇぇぇ！","一発めぇぇぇぇぇぇぇ！(各会場オーラス)","一発めぇぇぇぇぇぇぇ！(大阪オーラス)",
      "パリピポ","パリピポ(各会場オーラス)","パリピポ(兵庫オーラス)",
      "ラッキィィィィィィィ7(大阪,横浜,愛知,広島,福岡,新潟)","ラッキィィィィィィィ7(大阪,横浜,愛知,広島,福岡,新潟のオーラス)","ラッキィィィィィィィ7(大阪,宮城)","ラッキィィィィィィィ7(大阪オーラス)","ラッキィィィィィィィ7(宮城オーラス)",
      "24(ニシ)から感謝届けます♡","24(ニシ)から感謝届けます♡(オーラス)",
      "なうぇすと(〜横浜3日目)","なうぇすと(横浜4日目〜,福井,福岡,宮城,愛知,静岡,大阪,北海道,広島)","なうぇすと(各会場オーラス)","なうぇすと(広島オーラス)",
      "WESTival","WESTival(各会場オーラス)","WESTival(北海道オーラス)",
      "WESTV!","WESTV!(各会場オーラス)","WESTV!(北海道オーラス)",
      "W trouble12/11","W trouble12/12昼,12/13夜","W trouble12/12夜,12/13昼",
      "rainboW(北海道)","rainboW(宮城,愛知,新潟,埼玉,熊本)","rainboW(円盤)",
      "Mixed Juice(静岡3/20,熊本3/26,宮城4/1,宮城4/2,愛知4/10,愛知4/15,横浜4/28,北海道6/10)","Mixed Juice(静岡3/21,熊本3/27,宮城4/3,愛知4/9,大阪4/16,大阪4/17,横浜4/27昼,横浜4/29昼,横浜4/30,城ホ5/5昼,新潟5/15昼,北海道6/11)","Mixed Juice(横浜4/27夜,横浜5/1夜,城ホ5/5夜,新潟5/15夜,北海道6/12夜)","Mixed Juice(横浜4/29夜,横浜5/1昼,城ホ5/4,新潟5/16,北海道6/12昼)","Mixed Juice(北海道オーラス)",
      "TO BE KANSAI COLOR-翔べ関西から-(大阪)","TO BE KANSAI COLOR-翔べ関西から-(名古屋)","TO BE KANSAI COLOR-翔べ関西から-(東京)","TO BE KANSAI COLOR-翔べ関西から-(東京オーラス)",
      "POWER(宮城)","POWER(横浜,福岡,新潟,静岡,大阪,北海道,愛知)","POWER(愛知オーラス)",
      "AWARD(大阪)","AWARD(新潟)","AWARD(宮城)","AWARD(愛知)","AWARD(横浜,静岡,福岡,広島,北海道)","AWARD(北海道オーラス)",
      "DOME TOUR AWARD(大阪,福岡)","DOME TOUR AWARD(東京)","DOME TOUR AWARD(東京オーラス)",
      "A.H.O. -Audio Hang Out-(香川,大阪,福岡,宮城4/12)","A.H.O. -Audio Hang Out-(宮城4/13,北海道,横浜,新潟,静岡,愛知)","A.H.O. -Audio Hang Out-A.H.O(愛知オーラス)",
      "WESTA!(12/31昼)","WESTA!(12/31-1/1年越し)","WESTA!(1/1オーラス)",
      "唯一無二","唯一無二(千葉オーラス)",
    ],
    "ソロコン":[
      "INPUT⇄OUTPUT","INPUT⇄OUTPUT(なんばオーラス)"
    ],
    "フェス":[
      "メトロック2022(大阪)","LOVE MUSIC FESTIVAL2022","サマソニ2023(大阪,東京)","めざまし30周年フェス(東京)","メトロック2024(東京)","サマソニ2024(大阪,東京)","a-nation2024","KOYABU SONIC2024","CDTV ライブ！ ライブ！大感謝祭2024","CDTV ライブ！ ライブ！春の大感謝祭2025","メトロック2025(東京)",
      "WESSION FESTIVAL DAY1","WESSION FESTIVAL DAY2","LIVE AZUMA 2025","テレビ朝日ドリームフェスティバル2025", "What a Wonderful World!!25","DayDay. SUPER LIVE 2026","メトロック2026(大阪)","サマソニ2026(大阪,東京)",
    ],
    "ファンクラブ限定動画":[
      "WEST. Special Performance","ゴールデンウィークはWEST. WEEK!<Special Performance>","Special Performance 2026"
    ],
    "Happy Live with you":[
      "Johnny's World Happy LIVE with YOU(3/29)","Johnny's World Happy LIVE with YOU(6/18)",
    ],
    "シングルアルバム特典":[
      "ジャニーズWEST デビュー記念イベント デビューしてもええじゃないか ～バンザイ!! その先の一等賞へ～","皆様のおかげSummer Carnival!","５周ねんやねん♪よろしゅうねん♪","Special Studio Recording(証拠[初回B])","Johnny's DREAM IsLAND 2020→2025 〜大好きなこの街から〜 大阪松竹座 ジャニーズWEST公演","SPECIAL LIVE(サムシング・ニュー[初回B])","スペシャルセッション(しあわせの花[初回B])",
    ],
    "YouTube生配信":[
      "新グループ名発表します","【WESTube生配信SP】結成10周年やねぇぇぇぇぇぇぇん","【WESTube生配信】4.23デビュー10周年やねぇぇぇぇぇぇぇんSP","【年越し生配信2024→2025】デビュー10周年ありがとう⭐️&登録者数100万人達成記念SP🎉 ✨100/100✨","【WESTube生配信】WEST. Special Street Live",
    ],
    "虹会":[
      "7周年生配信イベント「虹会」","8周年生配信トーク＆ライブ「虹会」","9周年生配信トーク＆ライブ「虹会」","10周年生配信トーク＆ライブ「虹会」","11周年生配信トーク＆ライブ「虹会」","12周年生配信トーク＆ライブ「虹会」",
    ],
    "WOWOW":[
      "WEST. 10th Anniversary Live “W”","WEST. 10th Anniversary Live “W”-Film edition-",
    ],
    "舞台":[
      "なにわ侍 ハローTOKYO!!","台風n Dreamer","なにわ侍 団五郎一座","WEST. 10th Anniversary 大阪松竹座公演(昼)","WEST. 10th Anniversary 大阪松竹座公演(夜)","WEST. 10th Anniversary 大阪松竹座公演(千穐楽)",
    ],
  };

  const performanceTypes = Object.keys(performanceCategories);

  const filteredPerformances = selectedPerformanceType
    ? performanceCategories[selectedPerformanceType]
    : [];

  const singers = Array.from(new Set(allSongs.map((song) => song.singer).filter(Boolean)));

  const startSecLimit = buildSecondsFromMinSec(startMin, startSec);

  // 開始時間変更時、現在の終了時間が新しい開始時間以下になったらリセット
  const checkAndResetEndIfInvalid = (nextStartMin, nextStartSec) => {
    const nextStartTotal = buildSecondsFromMinSec(nextStartMin, nextStartSec);
    const currentEndTotal = buildSecondsFromMinSec(endMin, endSec);

    if (nextStartTotal !== null && currentEndTotal !== null && currentEndTotal <= nextStartTotal) {
      setEndMin("");
      setEndSec("0");
    }
  };

  const handleStartMinChange = (val) => {
    const nextSec = getDefaultSecForMinute(val);
    setStartMin(val);
    setStartSec(nextSec);
    checkAndResetEndIfInvalid(val, nextSec);
  };

  const handleStartSecChange = (val) => {
    setStartSec(val);
    checkAndResetEndIfInvalid(startMin, val);
  };

  const handleEndMinChange = (val) => {
    setEndMin(val);
    if (val === "") {
      setEndSec("0");
      return;
    }

    const defaultSec = getDefaultSecForMinute(val);
    const minEndSec =
      startSecLimit !== null && startSecLimit !== undefined
        ? Math.max(MIN_ALLOWED_SEC, startSecLimit + 1)
        : MIN_ALLOWED_SEC;
    const mNum = Number(val);
    const validSecs = SECONDS.filter((s) => {
      const total = mNum * 60 + s;
      return total >= minEndSec && total <= MAX_ALLOWED_SEC;
    });

    if (validSecs.includes(Number(defaultSec))) {
      setEndSec(defaultSec);
    } else if (validSecs.length > 0) {
      setEndSec(String(validSecs[0]));
    } else {
      setEndSec("0");
    }
  };

  const sortOptions = [
    { label: "⇅ 名前順(あ→わ)", value: "name_asc" },
    { label: "⇅ 名前順(わ→あ)", value: "name_desc" },
    { label: "⇅ 古い曲順", value: "date_asc" },
    { label: "⇅ 新しい曲順", value: "date_desc" },
    { label: "⇅ 時間が短い順", value: "time_asc" },
    { label: "⇅ 時間が長い順", value: "time_desc" },
  ];

  const parsePerformanceEntry = (entry) => {
    const match = entry.match(/(.*?)\{(\d+)\}/);
    if (match && match[1] && match[2]) {
      return { name: match[1], order: parseInt(match[2], 10) };
    }
    return null;
  };

  const processedSongs = allSongs.flatMap((song) => {
    if (!song.performances || song.performances.length === 0) {
      return [
        {
          originalSong: song,
          performanceDetail: null,
          id: `song-${song.id}`,
        },
      ];
    }

    return song.performances
      .map((pEntry) => {
        const parsedPerformance = parsePerformanceEntry(pEntry);
        if (!parsedPerformance) {
          console.warn(
            `Warning: Could not parse performance entry: "${pEntry}" for song: "${song.title}"`
          );
          return {
            originalSong: song,
            performanceDetail: null,
            id: `song-${song.id}-unparsed-${pEntry.replace(/[^a-zA-Z0-9]/g, "")}`,
          };
        }
        return {
          originalSong: song,
          performanceDetail: parsedPerformance,
          id: `${song.id}-${parsedPerformance.name}-${parsedPerformance.order}`,
        };
      })
      .filter(Boolean);
  });

  let currentFilteredList = [];

  if (searchMode === "セトリ") {
    currentFilteredList = processedSongs.filter((item) => {
      if (!item.performanceDetail) {
        return false;
      }
      if (selectedPerformanceType === "") {
        return false;
      }
      if (search === "") {
        console.log(
          "DEBUG: セトリモードで検索値が空です。このアイテムは除外されます。",
          item.originalSong.title
        );
        return false;
      }
      const isTypeMatch =
        item.performanceDetail.name &&
        performanceCategories[selectedPerformanceType]?.includes(item.performanceDetail.name);
      const isNameMatch = item.performanceDetail.name === search;

      return isTypeMatch && isNameMatch;
    });

    currentFilteredList.sort((a, b) => {
      const aOrder = a.performanceDetail ? a.performanceDetail.order : Infinity;
      const bOrder = b.performanceDetail ? b.performanceDetail.order : Infinity;
      return aOrder - bOrder;
    });
  } else {
    currentFilteredList = allSongs.filter((song) => {
      const lower = search.toLowerCase();
      const normalizeText = (text) => {
        if (!text) return "";
        return text
          .toLowerCase()
          .replace(/[！♪？「」（）、。、～…]/g, "")
          .replace(/[\s ]+/g, " ")
          .trim();
      };

      if (searchMode === "タイトル") {
        return song.title.toLowerCase().includes(lower);
      }
      if (searchMode === "作詞者") {
        return song.lyricist.toLowerCase().includes(lower);
      }
      if (searchMode === "作曲者") {
        return song.composer.toLowerCase().includes(lower);
      }
      if (searchMode === "編曲者") {
        return song.arranger.toLowerCase().includes(lower);
      }
      if (searchMode === "歌詞") {
        return normalizeText(song.lyrics).includes(normalizeText(lower));
      }
      if (searchMode === "収録") {
        return search === "" || song.album.includes(search);
      }
      if (searchMode === "披露") {
        if (search === "披露あり") return song.announce == "t";
        if (search === "未披露") return song.announce === "f";
        return true;
      }
      if (searchMode === "ユニット") {
        return search === "" || song.singer === search;
      }
      if (searchMode === "タイアップ") {
        if (search === "あり") {
          return song.tiup && song.tiup.trim() !== "";
        }
        if (search === "なし") {
          return !song.tiup || song.tiup.trim() === "";
        }
        return true;
      }
      if (searchMode === "時間") {
        const rawMinSec = buildSecondsFromMinSec(startMin, startSec);
        const rawMaxSec = buildSecondsFromMinSec(endMin, endSec);

        if (rawMinSec === null && rawMaxSec === null) return true;

        const songSec = parseTimeToSeconds(song.time);
        if (songSec === null || songSec <= 0) return false;

        const minSec =
          rawMinSec !== null
            ? Math.min(MAX_ALLOWED_SEC, Math.max(MIN_ALLOWED_SEC, rawMinSec))
            : MIN_ALLOWED_SEC;
        const maxSec =
          rawMaxSec !== null
            ? Math.min(MAX_ALLOWED_SEC, Math.max(MIN_ALLOWED_SEC, rawMaxSec))
            : MAX_ALLOWED_SEC;

        return songSec >= minSec && songSec <= maxSec;
      }
      return true;
    });

    currentFilteredList.sort((a, b) => {
      const getCategory = (str) => {
        const char = str.charAt(0);
        if (char.match(/^[\u3040-\u30FF]/)) return 0; // ひらがな・カタカナ
        if (char.match(/^[a-zA-Z]/)) return 1; // アルファベット
        return 2; // 記号など
      };

      if (sortOption === "name_asc" || sortOption === "name_desc") {
        const catA = getCategory(a.titleKana);
        const catB = getCategory(b.titleKana);

        if (catA !== catB) {
          return sortOption === "name_asc" ? catA - catB : catB - catA;
        }

        return sortOption === "name_asc"
          ? a.titleKana.localeCompare(b.titleKana, "ja", { sensitivity: "base" })
          : b.titleKana.localeCompare(a.titleKana, "ja", { sensitivity: "base" });
      }

      if (sortOption === "date_asc") {
        return new Date(a.date) - new Date(b.date);
      }
      if (sortOption === "date_desc") {
        return new Date(b.date) - new Date(a.date);
      }
      if (sortOption === "time_desc" || sortOption === "time_asc") {
        const timeA = parseTimeToSeconds(a.time);
        const timeB = parseTimeToSeconds(b.time);

        const validA = timeA !== null && timeA > 0 ? timeA : null;
        const validB = timeB !== null && timeB > 0 ? timeB : null;

        // time が未設定の曲は常に一番後ろへ
        if (validA === null && validB === null) return 0;
        if (validA === null) return 1;
        if (validB === null) return -1;

        return sortOption === "time_desc" ? validB - validA : validA - validB;
      }

      return 0;
    });
  }

  const filteredSongs = currentFilteredList;

  const openModal = (song) => {
    setSelectedSong(song);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setSelectedSong(null);
  };

  const hasTimeInput = startMin !== "" || endMin !== "";
  const isTimeMode = searchMode === "時間";

  return (
    <div className="container">
      <h1>WEST. 楽曲リスト</h1>

      <div
        className="controls"
        style={
          isTimeMode
            ? {
                display: "flex",
                flexDirection: "row",
                flexWrap: "nowrap",
                alignItems: "center",
                gap: "0.45rem",
                overflowX: "auto",
                maxWidth: "100%",
                WebkitOverflowScrolling: "touch",
              }
            : undefined
        }
      >
        {/* 検索対象選択 */}
        <select
          className="search-mode-select"
          value={searchMode}
          onChange={(e) => setSearchMode(e.target.value)}
          style={
            isTimeMode ? { flex: "0 0 auto", minWidth: "max-content" } : undefined
          }
        >
          {searchModes.map((mode) => (
            <option key={mode} value={mode}>
              {mode}
            </option>
          ))}
        </select>

        {/* 入力欄の切り替え */}
        {searchMode === "収録" ? (
          <select value={search} onChange={(e) => setSearch(e.target.value)}>
            <option value="">すべての収録</option>
            {albums.map((album) => (
              <option key={album} value={album}>
                {album}
              </option>
            ))}
          </select>
        ) : searchMode === "ユニット" ? (
          <select value={search} onChange={(e) => setSearch(e.target.value)}>
            <option value="">すべてのユニット</option>
            {singers.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        ) : searchMode === "披露" ? (
          <select value={search} onChange={(e) => setSearch(e.target.value)}>
            <option value="">すべての曲</option>
            <option value="披露あり">披露あり</option>
            <option value="未披露">未披露</option>
          </select>
        ) : searchMode === "タイアップ" ? (
          <select value={search} onChange={(e) => setSearch(e.target.value)}>
            <option value="">すべて</option>
            <option value="あり">あり</option>
            <option value="なし">なし</option>
          </select>
        ) : searchMode === "セトリ" ? (
          <>
            {/* 1段目のセレクトバー：公演の種類 */}
            <select
              value={selectedPerformanceType}
              onChange={(e) => setSelectedPerformanceType(e.target.value)}
              className="control-select"
            >
              <option value="" disabled>
                公演の種類を選択
              </option>
              {performanceTypes.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
            {/* 2段目のセレクトバー：公演名 */}
            {selectedPerformanceType && (
              <select
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="control-select"
              >
                <option value="" disabled>
                  公演名を選択
                </option>
                {filteredPerformances.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            )}
          </>
        ) : searchMode === "時間" ? (
          <div
            className="time-search-range"
            style={{
              display: "inline-flex",
              flexDirection: "row",
              alignItems: "center",
              gap: "0.3rem",
              flexWrap: "nowrap",
              flex: "0 0 auto",
            }}
          >
            <MinSecSelectGroup
              label="開始"
              minVal={startMin}
              secVal={startSec}
              onChangeMin={handleStartMinChange}
              onChangeSec={handleStartSecChange}
              minLimitSec={null}
              isEndPicker={false}
            />
            <span style={{ flex: "0 0 auto" }}>〜</span>
            <MinSecSelectGroup
              label="終了"
              minVal={endMin}
              secVal={endSec}
              onChangeMin={handleEndMinChange}
              onChangeSec={setEndSec}
              minLimitSec={startSecLimit}
              isEndPicker={true}
            />
            {hasTimeInput && (
              <TimeClearButton
                onClick={() => {
                  setStartMin("");
                  setStartSec("0");
                  setEndMin("");
                  setEndSec("0");
                }}
              />
            )}
          </div>
        ) : searchMode === "歌詞" ? (
          <input
            type="text"
            placeholder="歌詞で検索..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        ) : (
          <input
            type="text"
            placeholder={`${searchMode}で検索...`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        )}

        {/* ソート選択 */}
        <select
          className="sort-select"
          value={sortOption}
          onChange={(e) => setSortOption(e.target.value)}
          style={
            isTimeMode ? { flex: "0 0 auto", minWidth: "max-content" } : undefined
          }
        >
          {sortOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <div style={{ marginBottom: "0.5rem", fontSize: "0.9rem" }}>
        {filteredSongs.length} 件の曲が見つかりました
      </div>
      <div className="song-list-wrapper">
        <div
          className={
            searchMode === "セトリ" && search !== ""
              ? "song-list show-performance-cols"
              : "song-list"
          }
        >
          <div className="song-header">
            <span>タイトル</span>
            <span>作詞者</span>
            <span>作曲者</span>
            <span>初収録</span>
            <span>発売日</span>
          </div>
          {filteredSongs.map((item) => (
            <div
              key={searchMode === "セトリ" ? item.id : item.id}
              className="song-card"
              onClick={() => openModal(searchMode === "セトリ" ? item.originalSong : item)}
            >
              <span className="song-title">
                {searchMode === "セトリ" ? item.originalSong.title : item.title}
              </span>
              <span>{searchMode === "セトリ" ? item.originalSong.lyricist : item.lyricist}</span>
              <span>{searchMode === "セトリ" ? item.originalSong.composer : item.composer}</span>
              <span>{searchMode === "セトリ" ? item.originalSong.album[0] : item.album[0]}</span>
              <span className="song-date">
                {searchMode === "セトリ" ? item.originalSong.date : item.date}
              </span>
            </div>
          ))}
        </div>
      </div>

      {isModalOpen && selectedSong && (
        <SongModal song={selectedSong} onClose={closeModal} />
      )}
    </div>
  );
}