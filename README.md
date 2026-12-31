# nienie

脆皮捏捏乐是一款手机和电脑都能玩的网页玩具。按住捏碎外壳，松手看软芯回弹。可以选草莓、布丁、抹茶、蓝莓、巧克力和咸鸭蛋。

[开始玩](https://nienie.wxa.net.cn/) · [直接捏咸鸭蛋](https://nienie.wxa.net.cn/?flavor=egg)

## 袋装咸鸭蛋

1. 按住蛋身，捏破蛋壳。蛋黄会从破口流进透明袋。
2. 点右上角的「重力」，按浏览器提示允许运动访问。把手机往一侧倾斜，蛋黄先流，蛋白随后跟上。平放手机让流动慢慢停下。
3. 用手指把流到袋角的馅料推回来，双指反复揉捏。点「再来」可以换一颗完整的蛋。

没有传感器时，按住「重力」按钮向目标方向拖动。电脑也可以用空格键按压、方向键揉捏、R 键重置。

## 本地运行

静态资源和原生 JavaScript 都在 `dist/` 下，无需安装前端依赖。在仓库根目录运行以下命令，然后打开 [本地预览](http://localhost:8080/)。

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist
```

在手机上测试真实倾斜请使用 HTTPS 地址。页面在本机处理姿态数据，切到其他口味或将页面放到后台时停止监听。

## 测试

使用 Node.js 运行以下测试。重力测试模拟了授权、屏幕旋转和四个方向的流动。

```sh
node tools/verify.cjs
node tools/verify-yolk.cjs
node tools/verify-tilt.cjs
```

`tools/bake.cpp` 和 `tools/film.cpp` 生成外壳、软芯与包装纹理。仓库内已包含生成好的 WebP 文件。

## GitHub Pages

`main` 保存源码和测试。发布时将 `dist/` 里的文件及子目录原样放入 `gh-pages` 分支根目录，保留 `.nojekyll` 和 `CNAME`。`CNAME` 指定自定义域名 `nienie.wxa.net.cn`，应用部署在域名根目录。
