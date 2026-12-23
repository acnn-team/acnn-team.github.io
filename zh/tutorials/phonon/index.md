---
title: "使用 ACNN 计算简谐声子谱"
layout: single
classes: wide
lang: zh
lang-ref: phonon
sidebar:
  nav: "docs"
---

在[晶体结构预测]({{ '/zh/tutorials/crystal-structure-prediction/' | relative_url }})中，凸包上的结构在给定压强下相对于已知竞争相具有热力学稳定性。如果原子稍微偏离平衡位置，结构还能保持稳定吗？本教程使用二阶力常数计算简谐声子谱，判断结构在简谐近似下的动力学稳定性，不考虑非谐效应。

主动学习在搜索不同配比和晶体结构的同时，也训练了一个覆盖多种局域原子环境的机器学习势。可以直接用这个势计算微小位移产生的原子力，快速筛查多个候选相。下面用 50 GPa 下的 SrB₄ 和 SrB₆ 演示这一过程，并用 DFT 检查频率误差。

## 准备结构和模型

从 `PD/IT47/` 选出 SrB₄ 和 SrB₆ 的结构文件，分别命名为 `SrB4.res` 和 `SrB6.res`。将它们与同一轮的 `POT/IT47/model-restart/model-100000` 放在同一目录下。

本例使用 Sr–B 体系在 50 GPa 下第 47 轮训练得到的势。用于自己的体系时，请换成相应的结构和模型，并检查训练集是否覆盖这些结构附近的原子环境。

## 计算简谐声子谱

以下命令分别在 50 GPa 下弛豫晶胞和原子位置，再用 [Phonopy](https://phonopy.github.io/phonopy/formulation.html) 的有限位移法计算简谐声子谱和声子态密度。

```console
$ acnn_phonon model-100000 SrB4.res -p 50 --supercell 2 2 2 --mesh 60 60 60 -o SrB4.phonon
$ acnn_phonon model-100000 SrB6.res -p 50 --supercell 2 2 2 --mesh 60 60 60 -o SrB6.phonon
```

## 判断动力学稳定性并与 DFT 比较

打开 `band_dos.png`，查看零频以下是否有虚频。SrB₄ 和 SrB₆ 的 `summary.json` 均显示 `stable_on_sampled_qpoints`，表明在采样的 q 点上未发现显著虚频。

下图对比了 50 GPa 下采用 2 × 2 × 2 超胞计算的 SrB₄ 和 SrB₆ 简谐声子谱及声子态密度，红线为 ACNN，黑线为 DFT。

![50 GPa 下 SrB₄ 和 SrB₆ 的简谐声子谱对比，黑线为 DFT，红线为 ACNN]({{ '/assets/images/phonon/SrB-50GPa-comparison.png' | relative_url }})
{: style="display: block; width: 90%; max-width: 820px; min-width: min(100%, 560px); margin: 1.5em auto;" }

如需更准确的声子频率，建议对弛豫后的结构施加微小原子位移，用 DFT 计算得到的原子力微调 ACNN 势，再与 DFT 声子谱对比验证。
