# 柏丽柜体查询工具

通过中文描述、型号或订货号查询 2027 英文销售手册。结果提供柜体图、配置、价格组点数和原册页码，可打开对应单页核对。

## 运行

在此目录运行 `python -m http.server 8000 --bind 127.0.0.1`，用浏览器打开 <http://127.0.0.1:8000/>。输入「转角地柜」按用途查找，或输入订货号 `35647` 查看对应型号和配置。

## 重建索引

从仓库根目录运行以下命令。生成器读取现有的 2027 手册分片和逐页清单，并将查询索引和单页预览写入本目录。

```sh
python -m pip install PyMuPDF Pillow
python tools/build_cabinet_lookup.py
```

## 开源许可

[MIT 许可证](LICENSE)适用于查询工具的源代码，包括本目录的 `index.html`、`lookup.js`、`terms.js`、本说明和[索引生成器](../../../tools/build_cabinet_lookup.py)。

nobilia 手册、插图、产品资料、价格表及其生成物（包括 `catalog.js` 和 `pages/`）的权利归各自权利人所有。使用或分发这些资料应遵循其适用授权。
