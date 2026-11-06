// Lottie の描画エンジン（WASM）を public/ に置く。
// 置かないと、動くたびに外部のCDN（jsdelivr）から読み込みに行ってしまう。npm install のあとに自動で動く。
import { copyFileSync, mkdirSync } from "node:fs";

mkdirSync("public/lottie", { recursive: true });
copyFileSync("node_modules/@lottiefiles/dotlottie-web/dist/dotlottie-player.wasm", "public/lottie/dotlottie-player.wasm");
