---
title: "工具"
layout: single
classes: wide
lang: zh
lang-ref: utilities
sidebar:
  nav: "docs"
---

本页介绍 ACNN-CSP {{ site.data.releases.current.version }} 随包提供的命令行工具。

## 部署和作业控制

### `acnn_deploy`

部署主动学习工作目录。

```console
$ acnn_deploy \
    -p 40 \
    -s SrB \
    -b Sr-Sr=2.075,Sr-B=1.671,B-B=1.267 \
    -n amd9654 \
    -e vasp
```

| 参数 | 含义 |
| --- | --- |
| `-p, --pressure` | 目标压强（GPa）。 |
| `-s, --seed` | 化学体系，如 `SrB`。 |
| `-b, --minbonds` | 各元素对的最小距离（Å），包括同种元素。 |
| `-n, --partition` | Slurm 分区或 Torque 队列。Bash 模式下可省略。 |
| `-e, --backend` | DFT 后端（`vasp`、`ares` 或 `qe`）。 |
| `-g, --generator` | 随机生成器：`calypso`（默认）或 `pyxtal`。 |
| `-S, --scheduler` | 任务系统：`slurm`（默认）、`torque` 或 `bash`。 |

Slurm 和 Torque 模式下前五项必填，每个参数只能指定一次。

### `acnn_sbatch`

通过 Slurm、Torque 或 Bash 提交作业脚本。

```console
$ acnn_sbatch sub-vasp.sh
# Bash deployment, from its DFT directory:
$ acnn_sbatch FPSrB-vasp.sh
```

### `acnn_wait`

等待当前用户指定名称的所有作业结束。

```console
$ acnn_wait FPSrB
$ acnn_wait TRAINSrB
$ acnn_wait RELAXSrB
```

Bash 模式下，请在项目目录或其子目录中运行这些命令。同时运行多个项目时，请使用不同的作业名。

### `acnn_limitjob`

等到 `FPSrB` 作业少于 4 个，再提交下一个作业。

```console
$ acnn_limitjob FPSrB 4
```

### `acnn_scheduler`

按作业名或工作目录查询作业。

```console
$ acnn_scheduler jobs --name RELAXSrB
$ acnn_scheduler jobs --name RELAXSrB --directory "$PWD" --exact-directory
```

## 随机和遗传结构生成

### `acnn_xtalgen`

用 PyXtal 生成随机结构。配比和体积（Å³）均按完整晶胞指定。

```console
$ acnn_xtalgen --formula Sr4B25 --count 5 --volume 250 \
  --bonds 'Sr-Sr=2.075,Sr-B=1.671,B-B=1.267' \
  --output xtal_output
```

默认从 2–230 号空间群中筛选兼容的空间群，每次尝试限时 30 秒。用 `--sg-cache FILE` 缓存筛选结果。

### `acnn_gagen`

从各元素原子数相同的父代 `.res` 文件生成子代结构。

```console
$ acnn_gagen -p KEEP -o children -n 20 \
  -d Sr-Sr=2.075 Sr-B=1.671 B-B=1.267 -b 0.7 -T 60 -s 140
```

| 参数 | 含义 |
| --- | --- |
| `-p, --parents` | 父代 RES 目录。 |
| `-o, --output` | 子代输出目录。 |
| `-n, --number` | 目标数量，超时的目标会跳过。 |
| `-f, --fractions` | 交叉、应变、扰动、置换、置换加应变的五个权重，默认 `3 3 2 1 1`。 |
| `-d, --min-distances` | 用多个 `A-B=Å` 参数提供成对距离。 |
| `-b, --bond-scale` | 所有距离的缩放，独立工具默认 `1.0`。 |
| `-T, --timeout` | 单个子代包含重试的时间上限，独立工具默认 `infinite`。 |
| `-s, --seed` | 随机数种子，独立工具默认 42。 |

只有一个父代时可用 `--single-parent-mutations`。子代结构需先优化，再按焓排序。

## 结构去重

### `acnn_dedup`

按最简化学式分组，对 `.res` 结构去重。

```console
$ acnn_dedup
$ acnn_dedup -d KEEP -d new_batch -l 2
$ find RELAX -type f -name '*.res' | acnn_dedup -l 3 -j 4
$ acnn_dedup -d candidates --reference PD -r -l 3 --format list > selected.list
```

不指定路径时从管道读取文件名，或扫描当前目录。用 `-r` 递归扫描，用 `-j` 并行处理多个配比。

| 等级 | 判重步骤 |
| --- | --- |
| 1 | 原子数相同、有效空间群字符串一致，且 ΔH≤0.0001 eV/atom、ΔV≤0.0001 Å³/atom。不比较压强。 |
| 2（默认） | 完成等级 1 后，用分元素 PDD 指纹比较结构，容差为 0.01 Å。支持不同 fu。 |
| 3 | 在等级 2 的基础上，用较严格的 StructureMatcher 容差匹配。 |
| 4 | 在等级 2 的基础上，用较宽松的 StructureMatcher 容差匹配。 |

每组默认保留每原子焓最低的结构。`--order input` 保留首个匹配结构，`--reference` 排除与参考结构重复的候选，`--keep N` 限制每个配比的保留数。

体积和焓按每个化学式单元输出。同一配比的最低焓显示绝对值，其余显示相对值。

`--delete` 删除重复结构，包括与参考结构重复的候选。仅因 `--keep` 数量限制而未选中的文件会保留。

## DFT 输出转 seed 结构

### `acnn_findpsd`

按元素顺序列出 ARES 或 QE 的赝势文件名。仅按文件名匹配。

```console
$ acnn_findpsd -d DFT Sr B
```

### `acnn_dft2seed`

将 VASP、ARES 或 Quantum ESPRESSO 计算结果转换为端点 `.res` 文件。

```console
$ acnn_dft2seed calculation/OUTCAR SEED/Sr.res
$ acnn_dft2seed calculation/ares.log SEED/B.res
$ acnn_dft2seed calculation/ SEED/reference.res
```

目录中应有 `OUTCAR`、`ares.log` 或 `pw.out`。存在多个输出文件时，请直接指定文件。

RES 记录压强（GPa）和包含 pV 的整胞焓（eV）。输入不完整时输出 `INCOMPLETE`，保留已有文件。

### `acnn_outcar2seed`

转换 VASP 最后一帧，要求电子自洽收敛。

```console
$ acnn_outcar2seed OUTCAR SEED/Sr.res
```

### `acnn_ares2seed`

转换已收敛的 ARES 2026 `scf`、`relax` 或 `vc-relax` 报告。

```console
$ acnn_ares2seed ares.log SEED/B.res
```

### `acnn_qe2seed`

转换已收敛的 QE `scf`、`relax` 或 `vc-relax` 结果。固定晶胞计算要求 `pw.out` 中保留 `PRESS` 警告行。`vc-relax` 使用最后一次自洽计算的应力报告中的压强。

```console
$ acnn_qe2seed pw.out SEED/Sr.res
```

## DFT 输出转 ACNN 训练数据

### `dft2xsf` 和 VASP 转换器

将一轮 DFT 结果转换为 `.xsf` 训练文件，自动识别 VASP、ARES 和 QE。

```console
$ dft2xsf DFT XSF 0 SrB
```

本例输出到 `XSF/IT0/`。对于 VASP，SCF 导出所有有效帧，OPT 只导出末帧。

也可单独转换或批量转换 VASP：

```console
$ vasp2xsf.py calculation/OUTCAR > trajectory.xsf
$ vasp2xsf_end.py calculation/OUTCAR > final.xsf
$ find DFT/IT0/SCF -name OUTCAR | vasp2xsf.py -o XSF/IT0 -p IT0_SCF_
```

每帧都需要电子自洽收敛，并包含能量、力和应力。批量转换时，无效输入标记为 `INCOMPLETE`，继续处理下一个文件。

### `acnn_ares2xsf`

将 ARES 2026 单点 SCF 结果转换为 `.xsf` 文件。

```console
$ acnn_ares2xsf calculation/ares.log > sample.xsf
$ acnn_ares2xsf -d DFT/IT0 -o XSF/IT0
$ find DFT/IT0/SCF -name ares.log | acnn_ares2xsf -o XSF/IT0 -p IT0_SCF_
```

批量转换时，每个计算输出一个文件。跳过不完整的报告，保留已有结果。

### `acnn_qe2xsf`

将 Quantum ESPRESSO 单点 SCF 结果转换为 `.xsf` 文件。

```console
$ acnn_qe2xsf calculation/pw.out > sample.xsf
$ acnn_qe2xsf -d DFT/IT0 -o XSF/IT0
```

### `acnn_recycling`

将 VASP 或 Quantum ESPRESSO 输出转换为训练数据。

```console
$ acnn_recycling run*/OUTCAR
$ acnn_recycling --calc qe --outdir qe_xsf run*/scf.out
```

### `acnn_checkdt`

检查 `.xsf` 中过大的力分量：

```console
$ acnn_checkdt -f 50 XSF/IT0
```

独立工具默认为 75 eV/Å 和当前目录，被拒绝的文件会去掉 `.xsf` 后缀，从后续训练扫描中排除。

<a id="谐声子计算"></a>

## 简谐声子计算

### `acnn_phonon`

使用 ACNN 模型计算二阶力常数和简谐声子谱。

```console
$ acnn_phonon model-last candidate.res -o candidate.phonon
$ acnn_phonon model-last candidate.res --supercell 3 3 3 --mesh 20 20 20
$ acnn_phonon model-last candidate.res --pressure 40 --fixed-cell
```

默认按 RES 文件中的压强优化晶格和原子位置。用 `--pressure` 指定压强，或用 `--fixed-cell` 固定晶格、只优化原子位置。

请指定尚不存在的输出目录。主要输出文件如下。

- 运行记录：`summary.json`、`run.log`、`model.log`。
- 结构：`POSCAR`、`PRIMITIVE.vasp`。
- 力常数：`FORCE_CONSTANTS`、`phonopy_params.yaml`。
- 能带与网格：`band.yaml`、`mesh.npz`。
- 态密度与绘图：`total_dos.dat`、`band_dos.png`。

若结构未包含模型中的全部元素，用 `--types Sr B` 指定完整元素列表。稳定性判断仅针对采样的 q 点。

## 优化后处理和安全检查

### `acnn_bsafe`

检查当前目录下所有 `.res` 结构是否满足成对最小键长限制。

```console
$ acnn_bsafe -b "Sr-Sr=2.075,Sr-B=1.671,B-B=1.267" -x 0.6
```

参数：

| 参数 | 含义 |
| --- | --- |
| `-b, --bond` | 逗号分隔的最小键长限制。 |
| `-x` | 所有最小键长的缩放因子，默认 `1.0`。 |

输出每个 `.res` 文件的结构名、压强和 `True`/`False`。对于不安全结构，还会报告违反限制的原子对、原子序号、实际距离和阈值。

### `acnn_ckrelax`

检查 ACNN relaxation 轨迹，把安全的最终结构转换成 `.res`；如果最终结构不安全，则寻找最后一个安全 step。

```console
$ export opt_dir="SrB-1 SrB-2 SrB-3"
$ acnn_ckrelax -b "Sr-Sr=2.075,Sr-B=1.671,B-B=1.267" -x 0.6 -p 40 -c 192
```

参数：

| 参数 | 含义 |
| --- | --- |
| `-b, --bond` | 逗号分隔的最小键长限制。 |
| `-x` | 所有最小键长的缩放因子。 |
| `-p, --press_in_gpa` | 写入 `.res` 元数据的压强，单位 GPa。 |
| `-c, --core` | 并行进程数。 |

`acnn_ckrelax` 从环境变量 `opt_dir` 读取需要检查的 relaxation 目录列表。每个目录应包含 `relax.vasp` 和 `relax.conv`。

输出：

| 情况 | 输出 |
| --- | --- |
| 最终结构安全 | `RELAX_DIR/RELAX_DIR-out.res` |
| 最终结构不安全但存在安全中间步 | `RELAX_DIR/RELAX_DIR-limitbonds.res`，并复制到 `LIM/` |

若系统中有 `cabal`，脚本会用它给生成的 `.res` 标注对称性。

## 相图工具

### `acnn_pdhtml`

读取当前目录所有 `.res` 文件并生成交互式相图 HTML。

```console
$ acnn_pdhtml
```

输出：

```text
pd.html
```

脚本使用 ASE 读取 `.res` 文件，并用 `pymatgen.analysis.phase_diagram` 构建相图。

### `acnn_pdb`

打印当前目录所有 `.res` 文件的相图稳定性信息。

```console
$ acnn_pdb
```

输出按 energy above hull 排序。稳定结构标记为 `+`，不稳定结构标记为 `-`。

### `acnn_shull`

打印当前目录所有 `.res` 文件的 hull 信息。

```console
$ acnn_shull
```

每行包含文件名、约化组分、元素种类数、energy above hull 和 formation energy per atom。

## 结构数据库工具

### `acnn_builddb`

把目录树中的 `.res` 文件导入 SQLite 数据库。

```console
$ acnn_builddb structures.db RSS/Base
```

用法：

```console
$ acnn_builddb <DB> <SRC>
```

数据库表为 `structures(id, filename, content, used)`。重复文件名会被忽略，也可以向已有数据库追加结构。

### `acnn_mergedb`

把一个结构数据库合并到另一个数据库。

```console
$ acnn_mergedb all.db new_batch.db
```

用法：

```console
$ acnn_mergedb <DST> <SRC>
```

源数据库以只读方式打开；目标数据库中已有的重复文件名会被忽略。

### `acnn_statdb`

打印结构数据库统计信息。

```console
$ acnn_statdb structures.db
```

输出 total、used 和 unused 的结构数量。

## 模型和模拟分析

### `acnn_emodel`

使用当前目录的 `in.acnn` 模板评估 ACNN 模型在数据集上的误差。

```console
$ acnn_emodel model-001 DT
```

用法：

```console
$ acnn_emodel <MODEL_PATH> <DT_PATH>
```

脚本修改 `in.acnn` 中的 `evalmodelpath` 和 `evaldatapath`，运行：

```console
$ acnn -eval in.acnn.tmp
```

然后用 `evalan.py` 分析输出。原始评估结果写入 `eval-<model_basename>-<dataset_basename>`。

对于前馈模型，可在 `in.acnn` 中设置 `thread` 并行评估多个结构。使用 `types` 且不含注意力机制的模型还可运行 `acnn -eval-ad in.acnn`，用 FP64 自动微分核对结果。

### `acnn_estvol`

从 `.res` 结构中用最小二乘拟合估计每种元素的原子体积。

```console
$ cat *.res | acnn_estvol
```

脚本从标准输入读取 `.res`，调用 `cryan -r -l`，提取组分和体积，并求解元素体积的线性最小二乘问题。

### `acnn_lmp_thermodata`

解析 LAMMPS thermo block，并把每个 block 绘制成 PDF。

```console
$ acnn_lmp_thermodata log.lammps
```

输出文件：

```text
block-0.pdf
block-1.pdf
...
```

图中显示各 thermo 列随 `Step` 的变化，并带有采样均值和标准差标记。

## 结构操作

### `acnn_supercell`

从结构文件构建超胞，并把 POSCAR 文本写到标准输出。

```console
$ acnn_supercell POSCAR 2,2,1 > POSCAR.super
```

用法：

```console
$ acnn_supercell <file> <nx,ny,nz>
```

脚本使用 pymatgen 读取输入结构，按给定倍数扩胞，并输出 VASP POSCAR 格式。

### `acnn_symop`

打印空间群的对称操作。

```console
$ acnn_symop 166
$ acnn_symop R-3m
```

用法：

```console
$ acnn_symop <space_group_symbol_or_number>
```

输出包括空间群符号、国际编号、对称操作数量、xyz 表达式、旋转矩阵和平移向量。

## AIRSS 转换辅助工具

### `cabal`

`cabal` 是 AIRSS 提供的结构格式转换工具，常用于 `.res`、POSCAR、CIF 等格式之间的转换。

```console
$ cabal res poscar < input.res > POSCAR
$ cabal poscar res < POSCAR > output.res
```

### `ca`

`ca` 是 AIRSS 结构分析工具的封装，可用于检查 `.res` 文件、组分、对称性，以及准备相图输入。

### `symm`

查找结构的空间群：

```console
$ symm test
```

对于名为 `test.res` 的文件，`symm test` 会读取该结构并报告检测到的对称性。
