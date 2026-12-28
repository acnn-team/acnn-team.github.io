---
title: "使用 ACNN 主动学习进行晶体结构预测"
layout: single
classes: wide
lang: zh
lang-ref: crystal-structure-prediction
sidebar:
  nav: "docs"
---

本教程介绍 ACNN 主动学习晶体结构预测工作流。示例采用 40 GPa 下的 Sr-B 体系，同样的流程也适用于其他二元和多元体系。

工作流支持两种结构生成模式：

1. **在线模式（推荐）：** 在 `RSS/comp.txt` 中提供配比列表，由选定的生成器（推荐 CALYPSO）生成结构，ACNN 优化通过 Slurm、Torque 或单节点 Bash 运行。
2. **离线模式：** 提前生成结构，将 `.res` 文件放入 `RSS/Base`。

两种模式共用 DFT、训练、相图及主动学习阶段。在线模式无需用户提前准备结构，直接从 `RSS/comp.txt` 开始。

> **注意：** 启动前应确保 ACNN-CSP、选定的结构生成器、支持的 DFT 后端及所选任务系统需要的命令均可用，详见[安装文档]({{ '/zh/installation/' | relative_url }})。

部署工作流
----------

下面以 40 GPa 下的二元 Sr-B 体系为例，使用 VASP 进行第一性原理计算，Slurm 分区为 `amd9654`。

```console
$ mkdir SrB-40GPa
$ cd SrB-40GPa

$ acnn_deploy \
    -p 40 \
    -s SrB \
    -b Sr-Sr=2.075,Sr-B=1.671,B-B=1.267 \
    -n amd9654 \
    -e vasp
```

上述 Slurm 示例中五个参数均需提供：

- `-p`：目标压强，单位 GPa。
- `-s`：化学体系，元素符号应正确区分大小写。
- `-b`：元素对最小距离，单位 Å。
- `-n`：Slurm 分区或 Torque 队列。Bash 模式下可省略。
- `-e`：第一性原理后端，选择 `vasp`、`ares` 或 `qe`。

随机结构生成推荐使用 CALYPSO。在部署命令后加 `-g pyxtal`（或 `--generator pyxtal`）可使用 PyXtal，由包内的 `acnn_xtalgen` 提供初始化和在线优化所需结构。

部署后的工作目录包含：

```console
$ ls

DFT  PD  POT  RELAX  RSS  SEED  XSF  auto  auto-online
```

`auto-online` 和 `auto` 分别对应在线、离线模式。

目录职责：

| 目录 | 作用 |
| --- | --- |
| `RSS/` | 保存配比输入和结构生成工具。 |
| `RSS/Base/` | 在线模式自动在此建立第 0 轮的小型初始结构集；离线模式则由用户提前准备大型候选结构池。 |
| `DFT/` | 准备并提交 VASP、ARES 或 Quantum ESPRESSO 标注计算。 |
| `XSF/` | 将已完成的 DFT 输出转换成 [`.xsf`]({{ '/zh/technical-reference/xsf-file/' | relative_url }}) 训练数据。 |
| `PD/` | 构建凸包和相图文件。 |
| `POT/` | 生成 ACNN 训练输入并提交训练作业。 |
| `RELAX/` | 两种模式都在此优化候选：离线批量优化已有结构，在线生成结构并进行 ACNN 优化。 |
| `SEED/` | 保存相图使用的已知端点和参考相。 |

迭代流程为：

1. 准备或生成需要第一性原理标注的结构。
2. 将完成的 DFT 计算转换为 ACNN 训练数据。
3. 使用标注结构构建相图。
4. 训练或续训 ACNN 势。
5. 按在线或离线模式生成、优化候选结构。
6. 为下一轮 DFT 选择低能结构和不安全结构。


修改个性化文件
--------------

部署脚本提供工作流模板。提交前需要检查集群路径、DFT 输入参数、赝势和 Slurm 资源。

<div class="dft-tabs" role="group" aria-label="DFT 后端">
  <input type="radio" name="dft-backend" id="dft-vasp" aria-controls="vasp-settings" checked>
  <label for="dft-vasp">VASP</label>
  <input type="radio" name="dft-backend" id="dft-ares" aria-controls="ares-settings">
  <label for="dft-ares">ARES</label>
  <input type="radio" name="dft-backend" id="dft-qe" aria-controls="qe-settings">
  <label for="dft-qe">QE</label>
  <div id="vasp-settings" markdown="1">

**VASP**（*Vienna Ab initio Simulation Package*）是一款基于第一性原理的原子级材料模拟软件，可用于电子结构计算和量子力学分子动力学模拟等。

首先检查生成的输入模板：

```console
$ vi DFT/dyn_vasp_in
```

常见参数包括 `ENCUT`、`KSPACING`、`ISMEAR`、`SIGMA`、`EDIFF` 和 `PSTRESS`。

检查 VASP Slurm 脚本，按本机环境修改初始化脚本和可执行程序路径：

```console
$ vi DFT/sub-vasp.sh
```

为每个元素准备一个 VASP 赝势文件：

```console
$ ls DFT/POTCAR-*

DFT/POTCAR-B  DFT/POTCAR-Sr
```

  </div>
  <div id="ares-settings" markdown="1">

**ARES**（*Ab initio atomic mateRial modEling Software at JLU*）是由吉林大学自主开发的第一性原理原子级材料模拟软件套件。

使用 `-e ares` 部署后，检查生成的输入模板：

```console
$ vi DFT/dyn_ares_in
```

默认 `ECUT` 为 30 Ha，`KSPACING` 为 0.2 Å⁻¹。部署时指定的 `-p 40` 对应 `PRESS = 40`（GPa）。

检查 ARES Slurm 脚本，按本机环境修改初始化脚本和可执行程序路径：

```console
$ vi DFT/sub-ares.sh
```

在 `DFT/` 中为每个元素放置一个以元素符号开头的 UPF 赝势文件。脚本会自动匹配。

```console
$ ls DFT/*.UPF

DFT/B.UPF  DFT/Sr.UPF
```

  </div>
  <div id="qe-settings" markdown="1">

**Quantum ESPRESSO（QE）** 是一套用于电子结构计算和材料模拟的开源软件，基于密度泛函理论，采用平面波基组和赝势方法。在本工作流中，`pw.x` 通过自洽计算得到每个结构的总能量、原子受力和应力张量。

使用 `-e qe` 部署后，检查生成的输入模板：

```console
$ vi DFT/dyn_qe_in
```

默认截断能为 `ecutwfc = 80` Ry。脚本根据 `kspacing = 0.2` Å⁻¹ 和晶胞自动生成 K 点网格，写入 `pw.in`。

检查 QE Slurm 脚本中的环境设置和 `pw.x` 路径：

```console
$ vi DFT/sub-qe.sh
```

在 `DFT/` 中为每个元素放置一个以元素符号开头的 UPF 赝势文件。

```console
$ ls DFT/*.UPF

DFT/B.UPF  DFT/Sr.UPF
```

  </div>
</div>

生成的 DFT 作业使用单节点 MPI，通信配置应适用于单节点共享内存。

也请检查训练脚本中的环境和资源设置（通常不需要改）。

```console
$ vi POT/sub.sh
```

> **注意：** 检查每个生成的 Slurm 脚本中的环境初始化。编译器环境脚本和 DFT 可执行程序路径取决于具体安装位置。


准备端点结构
------------

端点是构建相图所需的已知结构。仅将它们放入 `SEED` 不会自动加入神经网络训练集。

端点使用 [`.res` 格式]({{ '/zh/technical-reference/res-file/' | relative_url }}) 保存：

```console
$ acnn_dft2seed OUTCAR SrB-end-Sr-1.res    # use ares.log for ARES or pw.out for QE
$ mv SrB-end-Sr-1.res SEED/
```

二元搜索需要为两个元素准备合适的端点，也可加入相图所需的其他可信参考相。


选择结构生成模式
----------------

两种模式的区别在于候选结构如何进入工作流。

| 模式 | 用户提供的结构输入 | 运行脚本 |
| --- | --- | --- |
| 在线模式（推荐） | 仅需 `RSS/comp.txt` | `auto-online` |
| 离线模式 | `RSS/Base` 中的 `.res` 文件 | `auto` |

同一个部署目录不要同时运行 `auto` 和 `auto-online`。


在线模式（推荐）
----------------

在线模式通过选定生成器生成结构，并使用当前 ACNN 模型优化，无需先建立大型静态结构库。配比通过共享任务队列分发，可同时运行多个 worker，每个 worker 中有多个单核优化 slot。

> **推荐配置：** 默认 CALYPSO 生成器要求 `calypso.x` 在 `PATH` 中可用。启动前检查：
>
> ```console
> $ command -v calypso.x
> ```


### 准备 `RSS/comp.txt`

创建两列配比文件：

```console
$ vi RSS/comp.txt
```

例如：

```text
# formula  structures
SrB        10
SrB2       10
Sr2B       10
SrB3       10
Sr3B       10
```

第一列为化学式，第二列为该化学式在每轮在线搜索中请求的总结构数。重复的化学式字符串会合并，结构数量相加。

如需同时搜索单质，可在 `comp.txt` 中加入 `Sr` 和 `B`。三元体系也可以加入二元配比。

初期可从每个配比约 10 个结构开始。随着主动学习迭代推进，再逐步增加数量。

一个实用指标是当前迭代 `RELAX/IT*/LIM` 中的文件数：

```console
$ find RELAX/IT0/LIM -type f -name '*limit*.res' | wc -l
```

将 `IT0` 换成正在检查的迭代。进入 `LIM` 的结构较少时，可在下一轮适当增加每个配比的数量；若很多结构进入 `LIM`，先维持较小数量，通过补充 DFT 数据改善势。

仅在第 0 轮初始化时，`DFT/init_online` 忽略第二列，按不同化学式分配自身的 `total_structures` 数量，建立初始 DFT 数据集。


### 在线初始化

在线模式无需提前准备初始结构。`DFT/init_online` 根据 `RSS/comp.txt` 中的化学式自动生成第 0 轮初始结构。压强相关体积和元素对距离已由 `acnn_deploy` 写入，通常不需要修改。


### 配置在线 worker

检查 `RELAX/dyn_online_submit` 开头的运行设置：

```console
$ vi RELAX/dyn_online_submit

slots_per_task=4
max_tasks=4
batch_popsize=50
partition="amd9654"
keep_n=${KEEP_N:-50}
dedup_level=${DEDUP_LEVEL:-2}
```

- `slots_per_task`：每个 worker 中并发的单核 ACNN 优化 slot 数。
- `max_tasks`：同时运行的 worker 数量上限。
- `keep_n`：每个完整晶胞配比保留的低焓、非重复结构数上限。
- `dedup_level`：batch／KEEP 去重等级。
- `batch_popsize`：将较大的结构请求拆分为 batch。
- `partition`：由 `acnn_deploy` 写入，可自行修改；Bash 不使用它提交队列。

最大并发优化数约为：

```text
slots_per_task × max_tasks
```

以上配置最多同时运行 16 个优化 slot。应按节点规模、内存和用户作业限制选择参数。

默认 worker 池包含 `max_tasks` 个 worker。若 worker 异常退出，且仍有未领取的 batch，会重新入队。


### 配置在线筛选

检查 `RELAX/ppr_online` 开头的筛选设置：

```console
$ vi RELAX/ppr_online

ncomp=120
nstruct=5
dedup_level=${DEDUP_LEVEL:-3}
dedup_jobs=${DEDUP_JOBS:-4}
```

`ncomp` 控制选择多少配比，`nstruct` 控制每个配比保留多少结构。


### 运行在线流程

建议使用 `tmux`，因为顶层工作流会经历多次作业提交和主动学习迭代。

```console
$ tmux new -s SrB

$ ./auto-online > log 2>&1
```

按 `Ctrl-b d` 离开会话，之后通过以下命令返回：

```console
$ tmux attach -t SrB
```

第 0 轮的 `auto-online` 依次执行：

1. 根据 `RSS/comp.txt` 生成初始结构。
2. 提交第一性原理计算。
3. 构建相图和训练数据。
4. 训练 ACNN 模型。
5. 提交在线结构生成与 ACNN 优化 worker。
6. 为下一轮 DFT 筛选结构。

后续迭代使用上一轮在线阶段选出的结构。


离线模式
--------

离线模式适合单独生成结构、汇总多个程序的结果，或先检查候选结构再进入 ACNN 工作流。


### 准备随机结构

ACNN 不限制结构的生成方式，但每个结构都应保存为 [`.res` 格式]({{ '/zh/technical-reference/res-file/' | relative_url }})。

将结构放到 `RSS/Base`：

```console
$ find RSS/Base -maxdepth 1 -name '*.res' | head

RSS/Base/SrB-2457776-286-1.res
RSS/Base/SrB-2457776-286-2.res
RSS/Base/SrB2-2457797-283-1.res
```

运行前检查结构集合：

```console
$ cd RSS/Base
$ ca -s
```

第 0 轮默认最多从 `RSS/Base` 中随机选择 500 个结构进行 DFT。需要调整时，修改 `DFT/mkdft` 中的 `RANDMAX`。


### 运行离线流程

返回项目根目录后启动 `auto`：

```console
$ cd ../..
$ tmux new -s SrB

$ ./auto > log 2>&1
```

也可以运行：

```console
$ nohup ./auto > log 2>&1 &
```

离线流程依次进行 DFT、数据转换、相图、训练、候选池批量优化，以及下一轮结构筛选。


检查工作流
----------

顶层日志记录当前的主动学习阶段：

```console
$ tail -f log
```

Slurm 作业可通过以下命令检查：

```console
$ squeue -u "$USER"
```

每轮会在 `DFT`、`XSF`、`PD`、`POT` 和 `RELAX` 下生成对应的 `ITN` 目录。某个阶段停止或作业失败时，检查该目录的日志。

正式运行前，先用少量配比确认：

- DFT 能正常启动并生成有效输出。
- DFT 结果能转成训练结构。
- ACNN 训练完成。
- ACNN 优化能够读取生成的模型。
- 相图和筛选结果正常生成。


工作流详解
----------

前面的章节介绍启动搜索的基本步骤，本节进一步说明生成脚本及每个主动学习阶段的作用和用法。


### 全局搜索设置

每轮开始时，`auto-online` 或 `auto` 会在项目根目录写入 `in.seed`：

```bash
IT=0
seed="SrB"
min_bonds="Sr-Sr=2.075,Sr-B=1.671,B-B=1.267"
bonds_scale=".7"
```

`IT` 是主动学习迭代编号，`seed` 是文件和任务命名使用的体系标签，`min_bonds` 定义优化的元素对安全距离，`bonds_scale` 对这些距离进行缩放。

在线模式在提交结构队列前调用 `RELAX/update_bonds_scale`，根据上一轮 limit 结构，在设定上下限之间调整缩放。写入下一轮 `in.seed` 时保留这一数值。

顶层脚本默认运行第 0 到 10 轮：

```bash
for l in $(seq 0 10); do
    ...
done
```

需要其他迭代次数时，请在启动前修改范围。


### 任务系统与环境

工作流支持 Slurm、Torque 和单节点 Bash，通过 `acnn_sbatch`、`acnn_wait` 和 `acnn_limitjob` 提交、等待和限制任务数。确认这些工具可用：

```console
$ command -v acnn_sbatch
$ command -v acnn_wait
$ command -v acnn_limitjob
```

检查以下文件中的任务名、队列、核数、时限、环境初始化及可执行程序路径：

```text
DFT/sub-vasp.sh
POT/sub.sh
RELAX/dyn_batch_relax_bfgs
RELAX/dyn_online_worker
```

典型的配置字段为：

```bash
#SBATCH --job-name=FPSrB
#SBATCH --partition=amd9654
#SBATCH --ntasks-per-node=48
source /public/env/compiler_intel2025 > /dev/null
```

Sr-B 示例的任务名为：

| 任务名 | 阶段 |
| --- | --- |
| `FPSrB` | 第一性原理标注 |
| `TRAINSrB` | ACNN 训练 |
| `RELAXSrB` | 离线优化或在线 worker |

部署时使用 `-S slurm`（默认）、`-S torque` 或 `-S bash` 选择任务系统。Torque 的 `-n` 指定集群队列；Bash 在已分配的单个节点或专用服务器运行，作业核数和并发数应符合实际可用资源。

Bash 具名作业脚本为 `DFT/FPSrB-vasp.sh`、`POT/TRAINSrB.sh` 和 `RELAX/RELAXSrB-worker.sh`。SEED 采用相同的 DFT 命名方式。Slurm／Torque 自动识别，Bash 部署会生成用于选择本机执行的项目标记。


### 第一性原理后端

通过以下命令准备 DFT：

```console
$ cd DFT
$ ./mkdft vasp
```

`auto-online` 和 `auto` 使用 `acnn_deploy -e` 选定的后端。

VASP 需要检查：

```text
DFT/dyn_vasp_in
DFT/sub-vasp.sh
DFT/POTCAR-Sr
DFT/POTCAR-B
```

40 GPa 部署会将 VASP 压强写成：

```text
PSTRESS = 400
```

VASP `PSTRESS` 的单位为 kbar，400 kbar 对应 40 GPa。其余 INCAR 参数也需要检查，包括：

```text
ENCUT
KSPACING
ISMEAR
SIGMA
EDIFF
NELM
```

部署压强也会写入相图脚本和结构优化命令。


### 第 1 步：建立第 0 轮数据集

两种模式准备 `RSS/Base` 的方式不同。

在线模式的第一轮调用：

```console
$ cd DFT
$ ./init_online ../RSS/comp.txt
```

`init_online` 会：

1. 读取 `RSS/comp.txt` 中不同的化学式。
2. 打乱化学式顺序。
3. 在这些化学式之间分配 `total_structures`。
4. 运行选定生成器，默认 CALYPSO，也可使用 PyXtal。
5. 将 `.res` 文件导出到 `RSS/Base`。
6. 检查分配数量和结构文件后，进入 DFT。

本次初始化的过程文件保存在：

```text
DFT/INIT/IT0-YYYYMMDD-HHMMSS/
```

可通过以下文件查看初始化分配：

```text
comp.init.txt
formulas.shuffled.txt
```

只有初始化步骤忽略 `RSS/comp.txt` 第二列。后续建立在线优化队列时，第二列决定请求数量。

离线模式需要在运行 `auto` 前填充 `RSS/Base`，也可手动使用附带生成器。AIRSS 示例：

```console
$ cd RSS
$ mkdir -p gen
$ cd gen
$ ../dyn_gcs ../comp.txt 4
```

CALYPSO 示例：

```console
$ ../dyn_gcs_calypso ../comp.txt 4
```

二者都从 `comp.txt` 的每一行读取配比和生成数量：

```text
SrB   200
SrB2  200
Sr2B  200
```

使用前检查生成器的元素、最小距离、体积和程序路径。将生成的 `.res` 移入实际的初始池：

```console
$ mkdir -p ../Base
$ find . -name '*.res' -type f -exec mv {} ../Base/ \;
$ cd ../..
```

两种模式都会在第 0 轮从 `RSS/Base` 最多抽取 `RANDMAX` 个结构进行 DFT：

```bash
RANDMAX=500
```

修改 `DFT/mkdft` 中的 `RANDMAX` 可调整初始标注数量。


### 第 2 步：提交 DFT 标注

VASP 部署的自动调用顺序为：

```console
$ cd DFT
$ ./mkdft vasp > log 2>&1
$ cd ..
$ acnn_wait FPSrB
```

第 0 轮 `mkdft` 从 `RSS/Base` 抽样；后续迭代读取上一轮后处理选出的结构：

```text
RELAX/IT*/FPC/SCF/
RELAX/IT*/FPC/OPT/
```

VASP 的 `batch_vasp` 为每个结构建立计算目录，写入 `POSCAR`、`INCAR` 和 `POTCAR`，复制并提交作业脚本。两组结构均在 `DFT/IT*/SCF/` 中进行单点自洽计算。



### 第 3 步：DFT 结果转为 ACNN 数据

等待对应任务名的 DFT 作业完成后，工作流运行：

```console
$ cd XSF
$ ./ry > log 2>&1
$ cd ..
```

完成的 DFT 结果被转换为 [`.xsf` 文件]({{ '/zh/technical-reference/xsf-file/' | relative_url }})，保存在：

```text
XSF/IT0/
XSF/IT1/
...
```

这些文件包含 ACNN 训练所需的结构、能量、力和 virial。`ry` 也会检查生成的数据；不能在迭代目录为空时直接继续训练。

`ry` 通过 `dft2xsf` 批量转换。不完整或未收敛的报告标记为 `INCOMPLETE` 后跳过，缺失标签不会补零。

检查转换结果：

```console
$ find XSF/IT0 -name '*.xsf' | wc -l
$ tail -n 50 XSF/log
```


### 第 4 步：构建相图

自动调用命令为：

```console
$ cd PD
$ ./mkpd > log 2>&1
$ cd ..
```

`mkpd` 将当前标注结构与 `SEED/*.res` 汇总，加入能量的压强—体积贡献，再构建凸包。第 0 轮的常见输出为：

```text
PD/IT0/cam
PD/IT0/cam1
PD/IT0/cam2
PD/IT0/*.html
PD/IT0/*.agr
```

焓修正为：

```text
EVpG=0.0062415091
H = EVpG * PRESS * VOL + energy
```

`PRESS` 由 `acnn_deploy` 按 GPa 写入。已安装 `gracebat` 和 `Rscript` 时，还可以生成二元、三元体系的绘图文件。


### 第 5 步：训练或续训 ACNN 势

自动调用顺序为：

```console
$ cd POT
$ ./tr
$ cd ..
$ acnn_wait TRAINSrB
```

`POT/tr` 建立：

```text
POT/IT0/DT/
POT/IT0/in.acnn
POT/IT0/sub.sh
```

Bash 部署的训练脚本为 `POT/IT0/TRAINSrB.sh`。

脚本汇总各轮可用训练数据、确定数据量并写入 ACNN 输入。重要默认参数包括：

```text
types            = Sr,B
rcut             = 6.5
acut             = 6.0
nbatch           = 1e5
batchsize        = 4
device           = cpu
float_type       = float64
hasattention     = false
cache_structure  = true
cache_derivative = true
```

续训方式为：

| 迭代 | 训练方式 |
| --- | --- |
| `IT=0` | 从头训练。 |
| `IT=1` | 从 `../IT0/model/model-last` 续训。 |
| `IT>=2` | 从上一轮 `model-restart/model-last` 续训。 |

正式运行前检查截断半径、基组大小、损失权重、训练步数、batch 大小和设备。


### 第 6A 步：在线生成与优化

训练完成后，在线模式运行：

```console
$ cd RELAX
$ ./update_bonds_scale >> log 2>&1
$ ./dyn_online_submit ../RSS/comp.txt >> log 2>&1
$ cd ..
$ acnn_wait RELAXSrB
```

提交脚本先合并重复的化学式：

```text
comp.txt
   |
   +--> comp.merged.txt
          |
          +--> comp.expanded.txt
                 |
                 +--> comp.queue.txt
```

例如 `batch_popsize=50` 时：

```text
SrB 120
```

会拆成：

```text
SrB 50 0001
SrB 50 0002
SrB 20 0003
```

展开后的 batch 打乱后写入 `RELAX/comp.queue.txt`。队列使用原子目录锁保护，多个 worker slot 可以分别领取不同 batch，避免领取同一行。

Slurm 每个 worker 的资源请求为：

```text
--ntasks=1
--cpus-per-task=slots_per_task
```

worker 启动 `slots_per_task` 个独立 shell slot，每个 slot 重复执行：

1. 锁定共享队列。
2. 领取下一个未分配的 batch。
3. 生成随机结构，有可用父代时也生成 GA 子代。
4. 转换结构格式。
5. 使用当前 ACNN 模型优化。
6. 检查键长和压强限制。
7. 与 KEEP 的有效结果联合去重，保留最多 `keep_n` 个低焓代表。

ACNN 命令形式为：

```console
$ acnn_relax -p 40 -m MODEL -t Sr,B
```

即使只优化单质 Sr，`-t` 仍需按模型中的顺序指定完整元素列表 `Sr,B`。如需混合精度优化，可加 `-f float32`，程序会在接近收敛时自动切换到 FP64。

生成及优化结果按配比和 batch 放在 `RELAX/IT*/` 下。

队列为空，或 `*limit*.res` 超过 `LIM_MAX` 时停止分配，默认上限为 100。limit 结构的数量也可用于判断下一轮是否增加 `RSS/comp.txt` 中的请求数量。


### 第 6B 步：离线批量优化

离线模式运行：

```console
$ cd RELAX
$ echo "y" | nohup ./dyn_batch_relax_bfgs > log 2>&1
$ cd ..
$ acnn_wait RELAXSrB
```

脚本选择最新训练模型：

```bash
pot=$(ls "$pot_dir"/model*/model-* | sort -V | tail -n 1)
```

从 `RSS/Base` 抽样候选，拆成分组后提交优化作业。重要参数为：

```text
press   = 40
frame   = 500
group   = 50
warp    = 4
job_max = 4
```

| 参数 | 含义 |
| --- | --- |
| `frame` | 抽样优化的候选结构数。 |
| `group` | 每个分组文件中的结构数。 |
| `warp` | 每个作业打包的优化分组数。 |
| `job_max` | 同时运行的优化作业数上限。 |

提交前脚本会打印动态参数并询问：

```text
CHECK THE PARAMETERS: [y/n]
```

顶层 `auto` 会自动传入 `y`。

不安全轨迹通过以下工具检查：

```console
$ acnn_ckrelax -b "$min_bonds" -x "$bonds_scale" -p "$press" -c "$NCORE"
```

违反安全条件的结构会复制到：

```text
RELAX/IT*/LIM/
```

limit 结构数超过配置上限时，离线优化批次停止。


### 第 7A 步：在线后处理

在线模式运行：

```console
$ cd RELAX
$ ./ppr_online >> log 2>&1
$ cd ..
```

`ppr_online` 汇总优化结果，合并不同 fu 的等价配比，构建按配比分组的凸包数据，并为下一轮 DFT 筛选候选。参数为：

```text
ncomp=120
nstruct=5
dedup_level=${DEDUP_LEVEL:-3}
dedup_jobs=${DEDUP_JOBS:-4}
```

选中的配比记录在：

```text
RELAX/IT*/PPR/selected_compositions.tsv
```

各配比的筛选结果位于：

```text
RELAX/IT*/PPR/selected/
```

汇总结果记录在：

```text
RELAX/IT*/PPR/final_selection.tsv
```

选出的 `.res` 结构链接到下一轮 FPC 目录。每个配比的文件都已生成后，筛选可能还会继续一小段时间，因为最终去重和汇总选择是独立步骤。

`acnn_dedup` 比较不同 fu 的候选和历史 PD 结构，默认使用等级 3、并行数 4。


### 第 7B 步：离线后处理

离线模式运行：

```console
$ cd RELAX
$ ./ppr >> log 2>&1
$ cd ..
```

`ppr` 将优化后的 `*out.res` 汇总到：

```text
RELAX/IT*/RES/
```

随后进行结构统计、能量处理、凸包分析和去重，下一轮 DFT 候选写入：

```text
RELAX/IT*/FPC/SCF/
RELAX/IT*/FPC/OPT/
```

`FPC/SCF` 通常包含低能或与凸包有关的候选；`FPC/OPT` 包含需要进一步第一性原理标注的 limit／不安全结构。

涉及不同元数相图时，可选择特定凸包焦点：

```console
$ ./ppr --focus 2
```

离线后处理完成后，可清理轨迹目录：

```console
$ cd RELAX
$ ./clean_traj >> log 2>&1 &
$ cd ..
```


ARES 和 Quantum ESPRESSO 使用相同流程，部署时分别选择 `-e ares` 或 `-e qe`。


换用其他体系
------------

大部分体系和工作流设置由 `acnn_deploy` 生成。启动新体系前检查：

| 项目 | 检查位置 |
| --- | --- |
| 体系标签 | `auto-online`、`auto` 和生成的 Slurm 任务名 |
| 元素列表 | `POT/tr`、优化命令和结构生成器 |
| 最小键长 | `in.seed`、在线生成器和安全检查 |
| 压强 | `DFT/dyn_*_in`、`PD/mkpd` 和优化命令 |
| 赝势 | `DFT/POTCAR-*` |
| 作业资源 | `DFT/sub-*.sh`、`POT/sub.sh` 及在线、离线优化脚本 |
| 在线结构数量 | `RSS/comp.txt` |
| 在线并发 | `slots_per_task`、`max_tasks` 和 `batch_popsize` |
| 离线初始池 | `RSS/Base/*.res`、`RANDMAX` 和 `frame` |

生成的优化脚本包含部署时项目的绝对路径。移动运行目录后，应检查并修改该路径，再提交优化作业。


常见问题
--------

### 在线初始化没有生成结构

检查：

```console
$ command -v calypso.x
$ cat RSS/comp.txt
$ find DFT/INIT \( -name calypso.log -o -name pyxtal.log \) -print
$ find RSS/Base -name '*.res' | wc -l
```

化学式需使用正确的元素符号，涉及的元素对距离需已包含在部署键长表中。


### 离线 `mkdft` 找不到结构

第 0 轮检查：

```console
$ find RSS/Base -name '*.res' | head
```

后续迭代检查：

```console
$ find RELAX/IT$((IT-1))/FPC -name '*.res'
```


### DFT 未提交

检查 Slurm、分区名和用户作业限制：

```console
$ command -v acnn_sbatch
$ squeue -u "$USER"
```

VASP 还需确认赝势文件名与元素一致：

```text
POTCAR-Sr
POTCAR-B
```


### 没有生成训练数据

检查 DFT 是否完成：

```console
$ find XSF/IT0 -name '*.xsf' | wc -l
$ tail -n 100 XSF/log
```

`POT/tr` 依赖 XSF 数据，空的 `XSF/IT*` 目录不能提供有效训练数据。


### 太多结构触及键长限制

检查：

```console
$ find RELAX/IT*/LIM -name '*limit*.res' | wc -l
```

检查 `in.seed` 中的 `min_bonds` 和 `bonds_scale`，在线模式还应查看 `RELAX/update_bonds_scale` 的输出。不合理的元素对距离可能使优化提前停止。


### 相图为空

检查：

```console
$ cat PD/IT0/cam
$ find SEED -name '*.res'
```

相图同时使用标注结构和端点。缺少元素端点时，凸包可能为空或难以解释。


最简命令汇总
------------

配置完成后，在线模式运行：

```console
$ ./auto-online > log 2>&1
```

离线模式运行：

```console
$ ./auto > log 2>&1
```

以 VASP 为例，手动运行共用的 DFT／训练阶段：

```console
$ cd DFT && ./mkdft vasp > log 2>&1 && cd ..
$ acnn_wait FPSrB

$ cd XSF && ./ry > log 2>&1 && cd ..

$ cd PD && ./mkpd > log 2>&1 && cd ..

$ cd POT && ./tr && cd ..
$ acnn_wait TRAINSrB
```

随后继续在线流程：

```console
$ cd RELAX
$ ./update_bonds_scale >> log 2>&1
$ ./dyn_online_submit ../RSS/comp.txt >> log 2>&1
$ cd ..
$ acnn_wait RELAXSrB
$ cd RELAX && ./ppr_online >> log 2>&1 && cd ..
```

或继续离线流程：

```console
$ cd RELAX && echo "y" | ./dyn_batch_relax_bfgs > log 2>&1 && cd ..
$ acnn_wait RELAXSrB
$ cd RELAX && ./ppr >> log 2>&1 && cd ..
```

> ACNN 已在多个体系中经过测试，表现出较高的效率、可靠性和成功率（不会使用的人除外）。

[下一篇教程 · 简谐声子计算]({{ '/zh/tutorials/phonon/' | relative_url }})
