---
title: "工具"
layout: single
classes: wide
lang: zh
lang-ref: utilities
sidebar:
  nav: "docs"
---

本页介绍 ACNN-CSP 1.4.0 安装的命令行工具，涵盖部署、作业控制、随机/遗传结构生成、去重、DFT 转换、声子、数据库和分析。

## 部署和作业控制

### `acnn_deploy`

部署主动学习工作流：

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
| `-p, --pressure` | 必需，目标压强，单位 GPa。 |
| `-s, --seed` | 必需，化学体系，元素符号大小写必须正确。 |
| `-b, --minbonds` | 必需，为全部无序元素对提供正的最小距离，包括同元素对，单位 Å。 |
| `-n, --partition` | 必需，原生队列/分区名；`-n ""` 使用默认队列。Bash 模式不向该队列提交任务。 |
| `-e, --backend` | 必需，DFT 后端：`vasp` 或 `ares`。 |
| `-g, --generator` | 随机生成器：`calypso`（默认）或 `pyxtal`。 |
| `-S, --scheduler` | 任务系统：`slurm`（默认）、`torque` 或 `bash`。 |

每个参数只能出现一次。部署时生成两种 DFT 后端，`auto` 和 `auto-online` 使用所选后端。`-S bash` 会生成带任务名的脚本，例如 `FPSrB-vasp.sh`、`TRAINSrB.sh` 和 `RELAXSrB-worker.sh`。

### `acnn_sbatch`

通过所选任务系统提交生成的作业脚本：

```bash
acnn_sbatch sub-vasp.sh
# Bash deployment, from its DFT directory:
acnn_sbatch FPSrB-vasp.sh
```

工具选择 `sbatch`、`qsub` 或后台 Bash。应使用针对该任务系统部署的脚本；它不会把任意 Slurm 指令翻译成 PBS 资源请求。提交失败时打印原因，每 30秒重试；若返回信息可能已经包含有效作业号，则不会盲目重复提交。

### `acnn_wait`

等待当前用户指定名称的作业结束，默认每 30秒查询一次：

```bash
acnn_wait FPSrB
acnn_wait TRAINSrB
acnn_wait RELAXSrB
```

Slurm/Torque 根据作业环境和可用命令自动选择。Bash 部署的 `.acnn-scheduler` 标记用于选择本机进程检查，工作流应在该项目目录下运行。Bash 作业名取自脚本文件名；同时运行的项目应使用不同名称，改名时同步修改提交、等待和限流名称。

### `acnn_limitjob`

等待指定名称的作业数量低于上限，默认每 20秒检查一次：

```bash
acnn_limitjob FPSrB 4
```

DFT batch 脚本使用它控制并发，Slurm、Torque 和 Bash 的接口相同。

### `acnn_scheduler`

上述工具共用的调度接口：

```bash
acnn_scheduler jobs --name RELAXSrB
acnn_scheduler jobs --name RELAXSrB --directory "$PWD" --exact-directory
```

常规工作流仍调用 `acnn_sbatch`、`acnn_wait` 和 `acnn_limitjob`。Slurm/Torque 自动判断，不需要项目标记；只有 Bash 部署会生成标记。

## 随机和遗传结构生成

### `acnn_xtalgen`

使用 PyXtal 按完整晶胞配比、体积和距离限制生成对称性随机结构：

```bash
acnn_xtalgen --formula Sr4B25 --count 5 --volume 250 \
  --bonds 'Sr-Sr=2.075,Sr-B=1.671,B-B=1.267' \
  --output xtal_output
```

程序按 Wyckoff 多重度筛选 2–230中允许的空间群，逐轮打乱并尝试；失败后继续补充，直到达到数量或 `--max-attempts` 上限。`--timeout` 默认为每次尝试 30秒，`--sg-cache FILE` 可缓存兼容空间群。输出包括命名的 `.res`、`generated_res.list`、`generation.json` 和 `attempts.jsonl`；`--res-dir DIR` 可将 RES 单独放置。生成过程中的 POSCAR 使用 `Direct`。

### `acnn_gagen`

从完整晶胞配比相同的父代 RES 结构产生未优化子代：

```bash
acnn_gagen -p KEEP -o children -n 20 \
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

仅剩一个不同父代时，可加 `--single-parent-mutations` 允许变异。子代的方法代码为 `GC`、`GS`、`GR`、`GP`、`GM`，文件名与 RES 内部名一致。子代含未优化标记和未知能量占位值，必须优化后才能作为按焓排序的结果使用。

在线工作流每个 batch 使用新种子；默认启用 GA、比例 0.5、距离缩放 0.7、单个子代 60秒。没有生成的 GA 数量由随机结构补齐。Conda 配方已包含 ASE-GA1.0.3。

## 结构去重

### `acnn_dedup`

对完整晶胞 AIRSS/ACNN `.res` 文件去重：

```bash
acnn_dedup
acnn_dedup -d KEEP -d new_batch -l 2
find RELAX -type f -name '*.res' | acnn_dedup -l 3 -j 4
acnn_dedup -d candidates --reference PD -r -l 3 --format list > selected.list
```

不指定路径时扫描当前目录的 `.res`，或从管道读入路径；目录递归扫描加 `-r`。不接受其它结构格式，坏文件和无效 RES 会跳过。空输入只打印表头。

| 等级 | 判重步骤 |
| --- | --- |
| 1 | 原子数相同、有效空间群字符串一致，且 ΔH≤0.0001 eV/atom、ΔV≤0.0001 Å³/atom。不比较压强。 |
| 2（默认） | 先等级 1，再使用分元素 PDD，容差 0.01 Å，可比较不同 fu 的等价晶胞。 |
| 3 | 先等级 1和 PDD，再使用严格 StructureMatcher 容差。 |
| 4 | 先等级 1和 PDD，再使用更宽松的 StructureMatcher 容差。 |

3/4 仅最后的 StructureMatcher 容差不同，等级 4不会重复运行等级 3。按最简配比分组比较，默认保留每原子焓最低的代表；`--order input` 保留先读入的匹配结构。匹配到 reference 的候选不论能量高低都会排除。`--keep N` 在去重后按配比截断，`-j` 用于配比组并行。

表格中的体积和焓按每 fu 输出，nfu 是原始晶胞的 fu 数，末列是分组文件数。同一配比最低焓为绝对值，其余为相对值。默认保留输入；显式加 `--delete` 才删除重复结构，不会删除仅因 `--keep` 截断而未选中的独立代表。在线 KEEP 默认等级 2，PPR 默认等级 3。

## DFT 输出转 seed 结构

### `acnn_dft2seed`

可使用自动识别后端的入口，或直接调用对应转换器：

```bash
acnn_dft2seed calculation/OUTCAR SEED/Sr.res
acnn_dft2seed calculation/ares.log SEED/B.res
acnn_dft2seed calculation/ SEED/reference.res
acnn_outcar2seed OUTCAR SEED/Sr.res
acnn_ares2seed ares.log SEED/B.res
```

目录输入必须只包含一种报告后端。VASP 使用正常完成且电子自洽收敛的最终结构；ARES 支持 2026版 SCF 输出。RES 的几何、名称和对称性由 `cabal`、`rres` 写入。

RES 压强为外部输入压强，单位 GPa：VASP 使用 `PSTRESS/10`，ARES 使用记录的 `[LATT] PRESS`；缺失时可根据报告的焓、自由能差和体积推算。焓是整个晶胞的总焓，只计入一次外压 pV，不是每原子或每 fu。内部名与输出文件名一致；输入不完整时报告 `INCOMPLETE`，保留已有端点。

### `acnn_outcar2seed`

VASP 专用入口：`acnn_outcar2seed OUTCAR OUTPUT.res`，使用上述相同的校验和 RES 元数据规则。

### `acnn_ares2seed`

ARES 2026 专用入口：`acnn_ares2seed ares.log OUTPUT.res`，使用上述相同的校验和 RES 元数据规则。

## DFT 输出转 ACNN 训练数据

### `dft2xsf` 和 VASP 转换器

工作流共用的转换入口按计算目录识别 VASP/ARES：

```bash
dft2xsf DFT XSF 0 SrB
```

输出位于 `XSF/IT0/IT0_SCF_*.xsf` 和 `IT0_OPT_*.xsf`。VASP 的 SCF 组导出所有有效帧，OPT 组只导出最后一帧，每组复用一个转换进程。

也可单独转换或批量转换 VASP：

```bash
vasp2xsf.py calculation/OUTCAR > trajectory.xsf
vasp2xsf_end.py calculation/OUTCAR > final.xsf
find DFT/IT0/SCF -name OUTCAR | vasp2xsf.py -o XSF/IT0 -p IT0_SCF_
```

报告必须正常结束，每个导出帧的电子自洽均应收敛，能量、力和应力必须存在且为有限值。缺失数据不会补零；无效计算报告 `INCOMPLETE`，批量转换继续。只有 POSCAR/XDATCAR 几何不能作为有标签的训练数据。

### `acnn_ares2xsf`

直接读取 ARES 2026 的 `ares.log`：

```bash
acnn_ares2xsf calculation/ares.log > sample.xsf
acnn_ares2xsf -d DFT/IT0 -o XSF/IT0
find DFT/IT0/SCF -name ares.log | acnn_ares2xsf -o XSF/IT0 -p IT0_SCF_
```

批量模式在同一进程中逐个读取、逐个写出，文件名包含相对计算路径。转换时校验结束标记、自洽收敛、元素、原子数和单位，再写出总能、坐标、力及 virial。不完整计算报告 `INCOMPLETE`，不停止整个批次，也不覆盖已有有效结果。该读取器用于 ARES 2026 SCF 报告，不处理优化轨迹。

### `acnn_recycling`

通过通用数据集入口转换带完整标签的输出：

```bash
acnn_recycling run*/OUTCAR
acnn_recycling --calc qe --outdir qe_xsf run*/scf.out
```

VASP 使用共用的有限值和收敛校验，只有几何的输入不能变成有标签训练数据。ARES 2026 请使用上面的 `acnn_ares2xsf`。

### `acnn_checkdt`

检查 `.xsf` 中过大的力分量：

```bash
acnn_checkdt -f 50 XSF/IT0
```

独立工具默认为 75 eV/Å 和当前目录，被拒绝的文件会去掉 `.xsf` 后缀，从后续训练扫描中排除。

## 谐声子计算

### `acnn_phonon`

用 ACNN 模型计算力常数和声子：

```bash
acnn_phonon model-last candidate.res -o candidate.phonon
acnn_phonon model-last candidate.res --supercell 3 3 3 --mesh 20 20 20
acnn_phonon model-last candidate.res --pressure 40 --fixed-cell
```

默认从 RES 或 `--pressure` 读取外压，优化晶胞与原子位置，并在优化前后约化原胞。`--fixed-cell` 只优化位置，`--keep-cell` 保留输入晶胞表示。默认力/应力收敛阈值为 1e-4 eV/Å 和 0.01 GPa。`--no-relax` 跳过优化，但仍检查平衡条件。

默认超胞各方向跨度至少 12 Å、最多 2000 个原子，位移 0.01 Å，q 网格 20×20×20。正式结论需要检查这些参数的收敛性。输出目录必须是新目录。主要输出为：

- 运行记录：`summary.json`、`run.log`、`model.log`。
- 结构：`POSCAR`、`PRIMITIVE.vasp`。
- 力常数：`FORCE_CONSTANTS`、`phonopy_params.yaml`。
- 能带与网格：`band.yaml`、`mesh.npz`。
- 态密度与绘图：`total_dos.dat`、`band_dos.png`。

若结构缺少模型中的元素，应通过例如 `--types Sr B` 提供完整元素集。稳定/不稳定/边界状态只针对采样 q 点，失败计算不会报告为稳定。本工具不提交 DFT 任务，也不训练模型。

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
