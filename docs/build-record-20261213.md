# ビルド記録 2026-12-13（裏ドラ表示牌の取得）

D02 方針に基づく記録。ユーザー指示（2026-12-13 08:45）で和了場面に
裏ドラ表示牌を出すため、`wasm/wasm_main.cpp` の HandTracker が
start_game の seed と局序数から壁を再現し（sim/engine.cpp の
splitmix64 シード導出＋buildWall と同一手順、同一バイナリ内の
std::shuffle）、王牌から裏ドラ表示牌を読んで `hora_detail` の
`ura_markers` として渡すよう変更した。配牌とドラ表示牌で再現を
検証し、不一致時は従来の点数照合フォールバックに戻る。
sanma-ai 本体は未変更、bot 構成も現行維持（守備ON・思考時間
上限なし・共通T一般化D既定ON・北抜きガード既定ON）。

## 配布 WASM の識別情報

- 配布物は `web/game.wasm.b64`。Vercel ビルド時に `web/game.wasm` に復元する。
- `web/game.wasm`（969,816 バイト）の SHA256 は
  `5b101687385f2a9e4bd31b3bf5346386cb8d4e966749a2d076d5d4b2eb99e66d`。
- `web/game.wasm.b64`（1,310,103 バイト）の SHA256 は
  `8eb60660629dead8d7d0ff7e949e1b0076fb3d6e19f8fa2bd9d2308204d88654`。
- `web/game.js`（28,411 バイト）の SHA256 は
  `c2f2981bc8cd796fa95c9d1083898e59d72cd6a2401b318e3821782c5cd757e7`
  （前回と同一）。
- b64 デコード結果と配布用 WASM のバイト一致を確認した。

## ソース対応関係

- sanma-ai コミット SHA は `0064f408d9c203c41b46a679162e8717525cc137`
  （前回 bot 差し替えと同一）。`git archive` で
  `/tmp/watai-sanma-build3` に clean export して使用した。
- sanma-interface のベースは `0a3dab9`。以下の変更を加えた
  未コミット状態でビルドした。
- ビルド日は 2026-12-13。

## 変更内容

- `wasm/wasm_main.cpp`: 壁再現による裏ドラ表示牌の取得
  （上記）。裏ドラ飜数も表示牌から正確に数えるようになり、
  支払い帯域内での1飜過少表示は解消。
- `web/index.html`: 長押しラグ 2秒→1秒、`>>` 等の二重発火修正
  （click 抑止をタイムスタンプ方式に）、和了牌→「ツモ／ロン」
  の間に 0.7秒、役パネルに裏ドラ表示牌の行を追加。
- `test/test_ui.cjs` / `test/test_hora_detail.cjs`: 上記の回帰
  テスト追加（裏ドラ表示牌は立直和了時のみ・枚数は開示済み
  表示牌数と一致・裏ドラ飜数は表示牌から再計算して一致）。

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

- 配布用オプションは前回記録（build-record-20261212-3.md）と同一。

## ゲート結果

- `node test/test_ui.cjs` TEST PASSED
- `node test/test_hora_detail.cjs 42 0` TEST PASSED（hora 8件）
- `node test/test_hora_detail.cjs 7 0` TEST PASSED
  （hora 6件、うち裏ドラ表示牌つき立直和了4件、表示牌から
  再計算した裏ドラ飜数と一致）。
