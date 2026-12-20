export type Locale = 'zh' | 'en';

export interface PageMeta {
  title: string;
  description: string;
}

export const meta: Record<Locale, Record<string, PageMeta>> = {
  zh: {
    index: {
      title: 'PC on iPhone — iOS 虚拟机 (VM) 模拟器与系统运行指南',
      description:
        'PC on iPhone 是基于 UTM 与 QEMU 优化的 iOS 虚拟机 (VM) 模拟器。让你在 iPhone 和 iPad 上极速运行 Windows、Linux 等桌面系统。',
    },
    features: {
      title: '功能 — PC on iPhone',
      description: 'PC on iPhone 的强大功能：输入交互、多窗口多任务、文件与外设。',
    },
    download: {
      title: '下载 — PC on iPhone',
      description: '下载 PC on iPhone，在 iPhone 上体验电脑系统。提供标准版、SE 版与 HV 硬件加速版。',
    },
    install: {
      title: '详细安装教程 — PC on iPhone',
      description: 'PC on iPhone 详细安装、签名与 JIT 配置指南。',
    },
    guide: {
      title: '详细使用教程 — PC on iPhone',
      description: 'PC on iPhone 虚拟机创建与使用指南。',
    },
    faq: {
      title: '常见问题 — PC on iPhone',
      description: 'PC on iPhone 常见问题与解决方案。',
    },
    fandback: {
      title: '问题反馈 — PC on iPhone',
      description: '提交您在使用 PC on iPhone 时遇到的问题或建议。',
    },
    gallery: {
      title: '系统画廊 — iOS 虚拟机 (VM) 镜像下载 — PC on iPhone',
      description: 'PC on iPhone 精选虚拟机镜像画廊，支持 .utm 包及 ED2K 原版系统直链下载。',
    },
    about: {
      title: '关于 — PC on iPhone',
      description: '了解 PC on iPhone 项目背后的故事与开源信息。',
    },
    '404': {
      title: '404 — 页面找不到 | PC on iPhone',
      description: '很抱歉，你要查找的网页找不到。搜索 PC on iPhone，或从网站地图找到需要的页面。',
    },
  },
  en: {
    index: {
      title: 'PC on iPhone — iOS Virtual Machine (VM) Simulator & Guide',
      description:
        'PC on iPhone is an iOS virtual machine (VM) simulator optimised from UTM and QEMU. Run Windows, Linux and other desktop systems at high speed on iPhone and iPad.',
    },
    features: {
      title: 'Features — PC on iPhone',
      description: 'What PC on iPhone can do: input, multitasking, files and peripherals.',
    },
    download: {
      title: 'Download — PC on iPhone',
      description:
        'Download PC on iPhone and run a computer system on your iPhone. Available in Standard, SE and HV hardware-accelerated editions.',
    },
    install: {
      title: 'Installation Guide — PC on iPhone',
      description: 'Step-by-step guide to installing, signing and configuring JIT for PC on iPhone.',
    },
    guide: {
      title: 'User Guide — PC on iPhone',
      description: 'How to create and use a virtual machine in PC on iPhone.',
    },
    faq: {
      title: 'FAQ — PC on iPhone',
      description: 'Frequently asked questions about PC on iPhone.',
    },
    fandback: {
      title: 'Feedback — PC on iPhone',
      description: 'Report a problem or share a suggestion about PC on iPhone.',
    },
    gallery: {
      title: 'Gallery — iOS VM Images for PC on iPhone',
      description: 'A handpicked gallery of tested .utm images and original system downloads for PC on iPhone.',
    },
    about: {
      title: 'About — PC on iPhone',
      description: 'The story and open-source information behind the PC on iPhone project.',
    },
    '404': {
      title: '404 — Page Not Found | PC on iPhone',
      description: 'Sorry, the page you requested could not be found. Search PC on iPhone or browse the site map.',
    },
  },
};

export const labels: Record<Locale, Record<string, string>> = {
  zh: {
    home: '首页',
    features: '功能',
    download: '下载安装',
    gallery: '系统画廊',
    install: '详细安装教程',
    guide: '详细使用教程',
    faq: '常见问题',
    about: '关于',
    navCta: '立即下载 PC on iPhone',
    menu: '切换菜单',
    mainNav: '主导航',
    switchLang: '切换语言',
    footerNote: 'Powered by',
  },
  en: {
    home: 'Home',
    features: 'Features',
    download: 'Download',
    gallery: 'Gallery',
    install: 'Installation Guide',
    guide: 'User Guide',
    faq: 'FAQ',
    about: 'About',
    navCta: 'Download PC on iPhone Now',
    menu: 'Toggle menu',
    mainNav: 'Main navigation',
    switchLang: 'Switch language',
    footerNote: 'Powered by',
  },
};
