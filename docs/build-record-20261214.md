# ビルド記録 2026-12-14（フリテン表示・％表示・一括解析）

D02 方針に基づく記録。ユーザー指示（2026-12-14 09:13）で
フリテン表示、解析結果の牌上％表示、一括解析を追加した。

- `wasm/analyze.cpp`: `analyze_position` に参考評価の有無を
  引数追加（`allowReference`。一括解析では高向聴参考評価を
  スキップする。1局面2〜31秒かかるため）。結果に
  `bypass` / `reference` フラグを追加。新規エクスポート
  `furiten_states` は1局分の全再生位置について席ごとの
  [河, 同巡, 立直] フリテンを返す（エンジンと同一の合法手
  判定で見逃しを再現するので、役なしテンパイの見逃しは
  フリテンにならない）。
- `wasm/human_player.cpp`: 決定リクエストの view に
  `furiten_temp` / `furiten_riichi` を追加（対局中のJS側
  フリテン追跡の再同期用）。
- `web/index.html`: 待ちパネルにフリテンラベル（河・同巡・
  立直の別）、対局中もテンパイ中は待ちパネルを表示、解析
  結果を softmax（温度50点、根拠はコード内コメント）で％化
  して候補牌の上に表示（立直候補は宣言牌に合算、実際の打牌
  は橙色、最善は★）、一括解析（自分の決定点のみ、進捗・
  キャンセル・EV損失順リスト・タップでジャンプ、結果
  キャッシュ）。
- `web/game-worker.js`: analyze に ref フラグ、furiten
  メッセージを追加。
- `build_wasm.sh`: `_furiten_states` をエクスポート追加。

sanma-ai 本体は未変更、bot 構成も現行維持（守備ON・思考時間
上限なし・共通T一般化D既定ON・北抜きガード既定ON）。

## 配布 WASM の識別情報

- 配布物は `web/game.wasm.b64`。Vercel ビルド時に `web/game.wasm` に復元する。
- `web/game.wasm`（983,815 バイト）の SHA256 は
  `757595ef40614da3d9ad3dc6927750470ca3c73b732e05728e6bafcfe3b3a25d`。
- `web/game.wasm.b64`（1,329,016 バイト）の SHA256 は
  `5a0662f23fa31f075d4000bb00a0dd5c66d91a3ea3b9e77181063a33e595a932`。
- `web/game.js`（28,553 バイト）の SHA256 は
  `d3fd76a5243fc5a6c76efb651f7898b0621219d96d86b8eea4c08ff174fd7f3c`。
- b64 デコード結果と配布用 WASM のバイト一致を確認した。

## ソース対応関係

- sanma-ai コミット SHA は `0064f408d9c203c41b46a679162e8717525cc137`
  （前回 bot 差し替えと同一）。`git archive` で
  `/tmp/watai-sanma-build4` に clean export して使用した。
- sanma-interface のベースは `94dcf3e`。上記変更を加えた
  未コミット状態でビルドした。
- ビルド日は 2026-12-14。

## ビルド条件

- Emscripten 3.1.64
- コマンド

```sh
export SANMA_AI_DIR=/tmp/watai-sanma-build4
export PATH=/home/hatch/workspace/emsdk/upstream/emscripten:$PATH
export EM_CACHE=$PWD/build/em-cache
./build_wasm.sh --node
./build_wasm.sh
base64 web/game.wasm > web/game.wasm.b64
base64 -d web/game.wasm.b64 | cmp - web/game.wasm
```

- 配布用オプションは前回記録（build-record-20261212-3.md）と同一
  （エクスポート関数に `_furiten_states` を追加した点のみ差分）。

## 実測（seed 42 テスト半荘、自分の決定点86件、VM実測）

- 一括解析（参考評価スキップ）: 合計 約7.7秒。評価できた
  3件、高向聴参考評価スキップ 64件、評価なし 19件。
  参考評価ありだと1局面2〜31秒で半荘分は数分規模になる。
- `furiten_states`: 7局分合計 約0.18秒。

## ゲート結果

- `node test/test_ui.cjs` TEST PASSED（フリテン表示・％変換・
  ％ラベル・一括解析の進捗/キャンセル/損失リスト/ジャンプの
  テスト追加）
- `test_options` OPTIONS TEST PASSED（全99件）
- `test_tracker` TRACKER TEST PASSED
- `node test/test_hanchan.cjs 42 0` TEST PASSED（7局、
  violations=0、fallbacks=0）
- `node test/test_hora_detail.cjs 42 0` TEST PASSED
  （hora 8件、裏ドラ表示牌つき立直和了6件）
- `node test/test_analyze.cjs` ANALYSIS TEST PASSED
  （決定点262件、bot席176件すべて実際の手と一致・不一致0、
  評価あり203件。ref=0 の参考評価スキップと
  `furiten_states` の形状・合成ケース（河/同巡/立直）を追加検証）
