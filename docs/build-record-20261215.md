# ビルド記録 2026-12-15（ポン仮適用＋bot差し替え）

D02 方針に基づく記録。ユーザー指示（2026-12-15 07:52）で
鳴き（ポン）を対戦確認用に仮適用した。測定前の仮適用であり、
スタート画面に「ポン仮適用中（測定前）」と表示する。

- bot プロファイル：`EvProfile::pon = true` を対局
  （`wasm/wasm_main.cpp`）と解析（`wasm/analyze.cpp`）の両方に
  設定。守備ON・思考時間上限なし・共通T一般化D既定ON・
  北抜きガード既定ONは現行維持。暗槓・加槓・大明槓は
  シャドウのみ（実行統合HOLD）のため有効化していない。
- sanma-ai は `0064f40` → `1fa3dd0` に差し替え。間に
  フェーズ5既定ON化、B2 包（pao）精算、B3 フリテン・
  合法手修正、B4 王牌15枚モデル＋暗槓ドラ即めくり、
  フェーズ6 L1測定環境、C1 ポン判断（既定OFF→今回ON）、
  槓シャドウ群（既定OFFのまま）が含まれる。
- interface グルー適応（sanma-ai 本体は未変更）：
  - `build_wasm.sh`: `engine/pon_decide.cpp` と
    `sim/kan_shadow.cpp` をリンク対象に追加。
  - B4 王牌モデル追随：初期 drawable 55→54
    （`wasm/wasm_main.cpp`、`wasm/analyze.cpp`、
    `web/index.html` の残り枚数初期値）、裏ドラ表示牌の
    壁スロットを旧 99+2k から 98-2k へ（初期ドラ表示牌は
    壁97番で検証）。
  - フェーズ5トレース追随：解析の候補抽出は
    `defense_decision` レコードのみを対象とし、
    `defense_phase5_fallback` レコード（EVなし）は
    評価なしとして扱う。高向聴局面の注記を
    「フェーズ5代替選択」に更新。
  - `test/test_ui.cjs`: 残り枚数初期値の期待値を追随。

## 配布 WASM の識別情報

- 配布物は `web/game.wasm.b64`。Vercel ビルド時に
  `web/game.wasm` に復元する。
- `web/game.wasm`（1,189,646 バイト）の SHA256 は
  `d1507f36b3f4468b4bd7fffebbacceb8ddb144482423adc06f53e4b1ace0231d`。
- `web/game.wasm.b64`（1,607,067 バイト）の SHA256 は
  `46f91fef6bba18eb6b8f527e1a514f4bce7861d56b31afd3ce0f758e6444034d`。
- `web/game.js`（29,414 バイト）の SHA256 は
  `75db7f381bb925656b6f7d56c3464dc3109fc17e22c1f7c9667d9046c3f30517`。
- b64 デコード結果と配布用 WASM のバイト一致を確認した。

## ソース対応関係

- sanma-ai コミット SHA は
  `1fa3dd0bc6d93de5d7112e6efdfa63f9db56bad3`。
  `/tmp/watai-sanma-build3` に clean checkout して使用した
  （本筋の作業ツリーは未変更）。
- sanma-interface のベースは `7c45da9`。上記変更を加えた
  未コミット状態でビルドした。
- ビルド日は 2026-12-15。

## ビルド条件

- Emscripten 3.1.64
- コマンド

```sh
export SANMA_AI_DIR=/tmp/watai-sanma-build3
export PATH=/home/hatch/workspace/emsdk/upstream/emscripten:$PATH
export EM_CACHE=$PWD/build/em-cache
./build_wasm.sh --node
./build_wasm.sh
base64 web/game.wasm > web/game.wasm.b64
base64 -d web/game.wasm.b64 | cmp - web/game.wasm
```

## ゲート結果

- `test_options` OPTIONS TEST PASSED（全99件）
- `test_tracker` TRACKER TEST PASSED
- `node test/test_ui.cjs` TEST PASSED
- `node test/test_hanchan.cjs 42 0` TEST PASSED
  （9局、violations=0、fallbacks=0。ポンイベント8件、
  うち人間席ポリシー2件・bot 6件で bot ポン発生を確認）
- `node test/test_hora_detail.cjs 42 0` TEST PASSED
  （hora 7件、裏ドラ表示牌つき立直和了5件）
- `node test/test_analyze.cjs` ANALYSIS TEST PASSED
  （bot席218件すべて実際の手と一致・不一致0、人間席101件、
  評価あり259件。ただし全体で約17分半かかり、解析は
  以前より重くなっている。一括解析は参考評価スキップの
  ため影響は限定的だが、高向聴局面の単独解析は
  長くかかる場合がある）
