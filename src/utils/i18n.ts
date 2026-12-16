export type AppLanguage = 'en' | 'hi';

export const APP_LANGUAGE_STORAGE_KEY = 'velacare_ui_lang_v1';

export function loadStoredAppLanguage(): AppLanguage {
  if (typeof window === 'undefined') return 'en';
  try {
    const val = window.localStorage.getItem(APP_LANGUAGE_STORAGE_KEY);
    return val === 'hi' ? 'hi' : 'en';
  } catch {
    return 'en';
  }
}

export function saveStoredAppLanguage(lang: AppLanguage): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(APP_LANGUAGE_STORAGE_KEY, lang);
  } catch {
    // ignore storage errors
  }
}

export interface SiteStrings {
  brandSubtitle: string;
  loadingSpace: string;
  loadingWorkspace: string;
  nav: {
    home: string;
    vcbot: string;
    vcbotMobile: string;
    explainer: string;
    explainerMobile: string;
    trends: string;
    medicines: string;
    medicinesMobile: string;
    care: string;
    careMobile: string;
    profileFallback: string;
  };
  langToggle: {
    en: string;
    hi: string;
    label: string;
  };
  auth: {
    headerSubtitle: string;
    passwordRecovery: string;
    welcomeBack: string;
    createHealthAccount: string;
    resetPasswordTitle: string;
    signInTitle: string;
    signUpTitle: string;
    signIn: string;
    signUp: string;
    passwordLogin: string;
    googleAccount: string;
    forgotHelper: string;
    emailOrLoginId: string;
    sendCode: string;
    sendingCode: string;
    back: string;
    enterCodeSentTo: string;
    sixDigitCode: string;
    newPasswordMin6: string;
    saveNewPassword: string;
    updatingPassword: string;
    passwordMin6: string;
    forgotPassword: string;
    enterPasswordPlaceholder: string;
    creatingAccount: string;
    signingIn: string;
    createAccountCta: string;
    signInWithPasswordCta: string;
    signUpFootnote: string;
    signInFootnote: string;
    googleSignUpText: string;
    googleSignInText: string;
    connectingGoogle: string;
    googleSignUpBtn: string;
    googleSignInBtn: string;
    feature1: string;
    feature2: string;
    feature3: string;
    tryNewHealthId: string;
    exploreDemo: string;
    heroOverlay: string;
    heroFallbackTitle: string;
    heroFallbackDesc: string;
    footerLeft: string;
    footerRight: string;
  };
  onboarding: {
    backToLogin: string;
    signOut: string;
    stepBadge: string;
    title: string;
    subtitle: string;
    requiredDetails: string;
    firstName: string;
    surname: string;
    age: string;
    dob: string;
    bloodGroup: string;
    selectBloodGroup: string;
    optionalHeading: string;
    weight: string;
    height: string;
    botheringRightNow: string;
    allergies: string;
    longTermIssues: string;
    savingHealthId: string;
    finishCta: string;
    requiredError: string;
  };
  home: {
    eyebrow: string;
    hey: string;
    ageLabel: string;
    dobLabel: string;
    bloodLabel: string;
    weightLabel: string;
    heightLabel: string;
    noAllergies: string;
    allergiesPrefix: string;
    feelingPrefix: string;
    focusPrefix: string;
    askVcBot: string;
    medicineExplainer: string;
    editProfile: string;
    pieTitle: string;
    pieSubtitle: string;
    lineTitle: string;
    lineSubtitle: string;
    medicinesTile: string;
    takenTodaySuffix: string;
    savedExplanationsTile: string;
    uploadRxHint: string;
    checkupReportsTile: string;
    tapCompareHint: string;
    addPdfPhotoHint: string;
    careTeamTile: string;
    oneTapSosHint: string;
    saveContactHint: string;
    latestRxHeading: string;
    latestRxEmptySub: string;
    openExplainer: string;
    whatItIs: string;
    simpleSteps: string;
    emptyRxText: string;
    explainRxBtn: string;
    shortcutChatTitle: string;
    shortcutChatSub: string;
    shortcutTrendsTitle: string;
    shortcutTrendsSub: string;
    shortcutCareTitle: string;
    shortcutCareSub: string;
  };
  charts: {
    emptyPie: string;
    totalSignals: string;
    emptyLine: string;
    pointsOverall: string;
    balanceScore: string;
    sliceLabels: Record<string, string>;
  };
  vcbot: {
    eyebrow: string;
    title: string;
    subtitle: string;
    autoLang: string;
    englishLang: string;
    hindiLang: string;
    historyTitle: string;
    newChat: string;
    historyEmpty: string;
    msgsLabel: string;
    savedConversation: string;
    freshSession: string;
    askAnythingPrefix: string;
    friendFallback: string;
    medsWord: string;
    reportsLinkedWord: string;
    introBeforeMeds: string;
    introBetweenMedsRx: string;
    introBetweenRxChk: string;
    introAfterChk: string;
    quickQuestionsLabel: string;
    starterPrompts: string[];
    listen: string;
    stop: string;
    thinking: string;
    inputPlaceholderEn: string;
    inputPlaceholderHi: string;
    send: string;
    hinglishTip: string;
  };
  explainer: {
    eyebrow: string;
    title: string;
    subtitle: string;
    useCamera: string;
    uploadPhoto: string;
    loadSampleRx: string;
    holdSteady: string;
    cancel: string;
    capturePhoto: string;
    noPhotoChosen: string;
    noPhotoHint: string;
    cardHeading: string;
    cardBody: string;
    readingRx: string;
    explainRxBtn: string;
    savedHeading: string;
    listenAll: string;
    listenHeader: string;
    listenSection: string;
    stop: string;
    section1Title: string;
    section2Title: string;
    section3Title: string;
    section4ATitle: string;
    section4BTitle: string;
    fallbackPrevention1: string;
    fallbackPrevention2: string;
    medicinesFoundTitle: string;
    medicinesFoundSub: string;
    saveToMedicines: string;
    quickCheckInLabel: string;
    feelPlaceholder: string;
    updatingAdvice: string;
    updateAdviceBtn: string;
    vcBotBannerBadge: string;
    vcBotBannerTitle: string;
    vcBotBannerBody: string;
    vcBotBannerCta: string;
    emptyTitle: string;
    emptyBody: string;
  };
  trends: {
    eyebrow: string;
    title: string;
    subtitle: string;
    checkingReports: string;
    runAnalysis: string;
    createPdf: string;
    pieTitle: string;
    pieSubtitle: string;
    lineTitle: string;
    lineSubtitle: string;
    directionImproving: string;
    directionNeedsCare: string;
    directionSteady: string;
    colTest: string;
    colEarlier: string;
    colLatest: string;
    colLevel: string;
    colMeaning: string;
    high: string;
    low: string;
    normal: string;
    askDoctorTitle: string;
    dailyHabitsTitle: string;
    uploadTitle: string;
    uploadSubtitle: string;
    readingReport: string;
    extractingSub: string;
    dropzoneTitle: string;
    dropzoneSub: string;
    allCheckupsTitle: string;
    noCheckupsEmpty: string;
  };
  medicines: {
    eyebrow: string;
    title: string;
    subtitle: string;
    calConnected: string;
    connectCal: string;
    todaysProgress: string;
    takenSuffix: string;
    listTitle: string;
    allSlot: string;
    slots: Record<'Morning' | 'Afternoon' | 'Evening' | 'Night', string>;
    noMedsPrefix: string;
    timeLabel: string;
    anytime: string;
    calAlertActive: string;
    calAlertBtn: string;
    takenTodayBtn: string;
    tickTakenBtn: string;
    addTitle: string;
    medNameLabel: string;
    quantityLabel: string;
    partOfDayLabel: string;
    exactTimeLabel: string;
    foodRuleLabel: string;
    noteLabel: string;
    saveMedBtn: string;
    calPromptNote: string;
    calModalEyebrow: string;
    calModalTitlePrefix: string;
    calModalDescBefore: string;
    calModalDescAfter: string;
    notNow: string;
    addingToCal: string;
    downloadIcsBtn: string;
    confirmAddAlert: string;
  };
  care: {
    eyebrow: string;
    title: string;
    subtitle: string;
    quickSosPrefix: string;
    savedNumbersTitle: string;
    noContactsEmpty: string;
    primarySosTag: string;
    callNow: string;
    sendSos: string;
    addTitle: string;
    personNameLabel: string;
    roleLabel: string;
    phoneLabel: string;
    notesLabel: string;
    primaryCheckbox: string;
    savePhoneBtn: string;
    sosDialogEyebrow: string;
    sosDialogSendTo: string;
    whatHappeningLabel: string;
    defaultUrgency: string;
    readySosLabel: string;
    copiedText: string;
    copyText: string;
    openSms: string;
  };
  preferences: {
    title: string;
    demoSubtitle: string;
    accountSubtitlePrefix: string;
    accountSubtitleSuffix: string;
    signInGoogle: string;
    exitDemo: string;
    signOut: string;
    languageSectionTitle: string;
    languageSectionSub: string;
    englishOption: string;
    hindiOption: string;
    calTitle: string;
    calConnectedSub: string;
    calDisconnectedSub: string;
    calConnectedBtn: string;
    calConnectBtn: string;
    firstName: string;
    surname: string;
    preferredName: string;
    age: string;
    dob: string;
    bloodGroup: string;
    selectOption: string;
    weight: string;
    height: string;
    feelingNow: string;
    allergies: string;
    healthFocus: string;
    sosNote: string;
    savedNotice: string;
    saving: string;
    saveChanges: string;
    changePwdTitle: string;
    curPwd: string;
    newPwd: string;
    confirmPwd: string;
    updatingPwd: string;
    updatePwdBtn: string;
    pwdUpdated: string;
  };
}

export const SITE_STRINGS: Record<AppLanguage, SiteStrings> = {
  en: {
    brandSubtitle: 'Simple Everyday Health & Care Helper',
    loadingSpace: 'Opening your VelaCare space...',
    loadingWorkspace: 'Loading your health reports, medicines, and chats...',
    nav: {
      home: 'Home',
      vcbot: 'VC Bot',
      vcbotMobile: 'VC Bot',
      explainer: 'Explainer',
      explainerMobile: 'Explain',
      trends: 'Trends',
      medicines: 'Medicines',
      medicinesMobile: 'Meds',
      care: 'Care Team',
      careMobile: 'Care',
      profileFallback: 'My Profile',
    },
    langToggle: {
      en: 'EN',
      hi: 'हिं',
      label: 'Website language',
    },
    auth: {
      headerSubtitle: 'Simple Everyday Health & Care Helper',
      passwordRecovery: 'Password Recovery',
      welcomeBack: 'Welcome Back',
      createHealthAccount: 'Create Your Health Account',
      resetPasswordTitle: 'Reset your password',
      signInTitle: 'Sign in to your care space',
      signUpTitle: 'Sign up & create your Health ID',
      signIn: 'Sign In',
      signUp: 'Sign Up',
      passwordLogin: 'Password Login',
      googleAccount: 'Google Account',
      forgotHelper:
        'Enter your registered email address (or login ID) and we will email you a 6-digit verification code to choose a new password.',
      emailOrLoginId: 'Email or Login ID',
      sendCode: 'Send 6-Digit Email Code',
      sendingCode: 'Sending code...',
      back: 'Back',
      enterCodeSentTo: 'Enter the 6-digit code sent to',
      sixDigitCode: '6-Digit Email Code',
      newPasswordMin6: 'New Password (at least 6 characters)',
      saveNewPassword: 'Save New Password',
      updatingPassword: 'Updating password...',
      passwordMin6: 'Password (min 6 characters)',
      forgotPassword: 'Forgot password?',
      enterPasswordPlaceholder: 'Enter your password',
      creatingAccount: 'Creating account...',
      signingIn: 'Signing in...',
      createAccountCta: 'Create Account & Set Up Health ID',
      signInWithPasswordCta: 'Sign In with Password',
      signUpFootnote: 'Your password stays safely protected. Next, fill in your personal Health ID.',
      signInFootnote: 'Sign in with your email or login ID to open your saved health space.',
      googleSignUpText:
        'Sign in with Google, then add your Name, Age, Date of Birth, Blood Group, Weight, and Height.',
      googleSignInText:
        'Sign in with your Google account to open your saved prescriptions, medicines, chats, and care team.',
      connectingGoogle: 'Connecting Google Account...',
      googleSignUpBtn: 'Sign up with Google & Create Health ID',
      googleSignInBtn: 'Sign in with Google',
      feature1: 'Talk to VelaCare Bot (VC Bot) anytime with your reports and medicines ready',
      feature2: 'Read prescriptions in plain English or हिन्दी with voice playback',
      feature3: 'Daily medicine check-ins, Google Calendar reminders, and instant SOS contacts',
      tryNewHealthId: 'Try New Health ID Setup',
      exploreDemo: 'Explore Demo Space',
      heroOverlay: 'Clear charts, simple everyday explanations, and your VC Bot — all in one calm space.',
      heroFallbackTitle: 'Calm, plain-language care records',
      heroFallbackDesc: 'Sign in with your password or Google account to keep your reports, medicines, and contacts together.',
      footerLeft: 'VelaCare Personal Care Helper',
      footerRight: 'For everyday understanding and tracking — always confirm big health decisions with your doctor.',
    },
    onboarding: {
      backToLogin: 'Back to Login',
      signOut: 'Sign Out',
      stepBadge: 'Step 2 of 2 · Personal Health ID Setup',
      title: 'Set up your personal Health ID',
      subtitle:
        'Tell us a few basics once so VC Bot, prescription explanations, and emergency SOS messages are made just for you. You can change anything anytime in Preferences.',
      requiredDetails: 'Required Details',
      firstName: 'First Name',
      surname: 'Last Name / Surname',
      age: 'Age',
      dob: 'Date of Birth',
      bloodGroup: 'Blood Group',
      selectBloodGroup: 'Select blood group',
      optionalHeading: 'Body Details & How You Feel Right Now (Optional — Editable Later)',
      weight: 'Weight',
      height: 'Height',
      botheringRightNow: 'What is bothering you right now?',
      allergies: 'Medicine or Food Allergies',
      longTermIssues: 'Long-Term Health Issues (if any)',
      savingHealthId: 'Saving Health ID...',
      finishCta: 'Finish Health ID & Open Home',
      requiredError:
        'Please fill in the required fields: First Name, Last Name, Age, Date of Birth, and Blood Group.',
    },
    home: {
      eyebrow: 'Your Health Home',
      hey: 'Hey',
      ageLabel: 'Age',
      dobLabel: 'DOB',
      bloodLabel: 'Blood',
      weightLabel: 'Weight',
      heightLabel: 'Height',
      noAllergies: 'No allergies listed',
      allergiesPrefix: 'Allergies:',
      feelingPrefix: 'Right now feeling:',
      focusPrefix: 'Health focus:',
      askVcBot: 'Ask VC Bot',
      medicineExplainer: 'Medicine Explainer',
      editProfile: 'Edit Profile',
      pieTitle: 'Where Your Health Stands',
      pieSubtitle: 'Healthy readings compared with areas needing a little care',
      lineTitle: 'How Your Health Is Moving',
      lineSubtitle: 'Tracks progress from your earliest checkup up to your latest report',
      medicinesTile: 'Medicines',
      takenTodaySuffix: 'taken today',
      savedExplanationsTile: 'Saved Explanations',
      uploadRxHint: 'Upload a prescription',
      checkupReportsTile: 'Checkup Reports',
      tapCompareHint: 'Tap to compare reports',
      addPdfPhotoHint: 'Add PDF or photo report',
      careTeamTile: 'Care Team',
      oneTapSosHint: 'One-tap call & SOS',
      saveContactHint: 'Save a contact number',
      latestRxHeading: 'Latest Prescription Explained',
      latestRxEmptySub: 'Take a photo of any prescription to understand it in simple words',
      openExplainer: 'Open Medicine Explainer',
      whatItIs: 'What It Is',
      simpleSteps: 'Simple Steps You Can Take',
      emptyRxText:
        'Upload or photograph any prescription to read what happened, what caused it, and what to do in simple English or Hindi.',
      explainRxBtn: 'Explain a Prescription',
      shortcutChatTitle: 'Chat with VC Bot',
      shortcutChatSub: 'Ask anything using your reports',
      shortcutTrendsTitle: 'Checkup Trends & PDF',
      shortcutTrendsSub: 'Upload PDF/photos & download report',
      shortcutCareTitle: 'Care Team & SOS',
      shortcutCareSub: 'One-tap dialer & emergency SMS',
    },
    charts: {
      emptyPie: 'Upload your first checkup report or prescription to see your health breakdown here.',
      totalSignals: 'Total Signals',
      emptyLine: 'Add checkup reports in the Trends tab to see your progress curve point by point.',
      pointsOverall: 'pts overall',
      balanceScore: 'Balance Score:',
      sliceLabels: {
        'In Healthy Range': 'In Healthy Range',
        'Higher Than Usual': 'Higher Than Usual',
        'Lower Than Usual': 'Lower Than Usual',
        'Healthy & Improving': 'Healthy & Improving',
        'Needs Watching': 'Needs Watching',
        'Active Care Plans': 'Active Care Plans',
      },
    },
    vcbot: {
      eyebrow: 'Personal Health Helper · Reads Your Reports & Medicines',
      title: 'VC Bot',
      subtitle:
        'Your chat stays active while you browse other tabs. Closing the site starts a fresh chat next time, while saved talks stay in History.',
      autoLang: 'Auto',
      englishLang: 'English',
      hindiLang: 'हिन्दी',
      historyTitle: 'Chat History',
      newChat: 'New Chat',
      historyEmpty:
        'Your past conversations with VC Bot appear here automatically so you can revisit them anytime.',
      msgsLabel: 'msgs',
      savedConversation: 'Saved Conversation',
      freshSession: 'Active Session',
      askAnythingPrefix: 'Ask anything,',
      friendFallback: 'Friend',
      medsWord: 'meds',
      reportsLinkedWord: 'reports linked',
      introBeforeMeds: 'Hi',
      introBetweenMedsRx: 'medicines',
      introBetweenRxChk: 'prescriptions',
      introAfterChk:
        'checkup reports. Ask me anything in English, हिन्दी, or Hinglish (like "bhai kesa h" or "dawai kab leni hai") — I will answer fast in clear everyday words.',
      quickQuestionsLabel: 'Quick questions to try:',
      starterPrompts: [
        'Explain my latest checkup reports in simple words',
        'When and how should I take my medicines today?',
        'What daily food and rest habits will help me most?',
        'मेरी अभी की दवाइयों और रिपोर्ट का आसान मतलब बताएं',
      ],
      listen: 'Listen',
      stop: 'Stop',
      thinking: 'VC Bot is replying...',
      inputPlaceholderEn: 'Ask VC Bot anything in English or Hinglish...',
      inputPlaceholderHi: 'अपना सवाल लिखें (जैसे: मेरी रिपोर्ट क्या कहती है?)...',
      send: 'Send',
      hinglishTip: 'Tip: Write in English, हिन्दी, or Hinglish — speech plays each word clearly.',
    },
    explainer: {
      eyebrow: 'Simple English & हिन्दी · Section-by-Section Listen Aloud',
      title: 'Medicine Explainer',
      subtitle:
        'Upload or photograph any prescription to read what the problem is, what caused it, how to prevent getting worse, and clear medical + home steps.',
      useCamera: 'Use Camera',
      uploadPhoto: 'Upload Photo',
      loadSampleRx: 'Load Sample Rx',
      holdSteady: 'Hold the prescription steady inside the frame.',
      cancel: 'Cancel',
      capturePhoto: 'Capture Photo',
      noPhotoChosen: 'No prescription photo chosen yet',
      noPhotoHint: 'Tap Use Camera, Upload Photo, or Load Sample Rx above.',
      cardHeading: 'Fast Plain-Words Breakdown',
      cardBody:
        'Photos are compressed automatically for speedy reading. We break doctor handwriting into simple numbered parts with separate Listen buttons for each section.',
      readingRx: 'Reading Prescription...',
      explainRxBtn: 'Explain This Prescription',
      savedHeading: 'Saved',
      listenAll: 'Listen All',
      listenHeader: 'Listen Title',
      listenSection: 'Listen',
      stop: 'Stop',
      section1Title: '1. What Is the Problem',
      section2Title: '2. What Caused It',
      section3Title: '3. What to Avoid & How to Prevent Worsening',
      section4ATitle: '4A. What to Do (Doctor Steps)',
      section4BTitle: '4B. What to Do From Your Side',
      fallbackPrevention1: 'Finish the prescribed medicine days fully unless your doctor asks you to stop.',
      fallbackPrevention2: 'Avoid triggers mentioned by your doctor until you recover.',
      medicinesFoundTitle: 'Medicines Found',
      medicinesFoundSub: 'Add these directly to your Medicines schedule.',
      saveToMedicines: 'Save to My Medicines',
      quickCheckInLabel: 'Quick check-in questions for you:',
      feelPlaceholder: 'Share how you feel right now for tailored next steps...',
      updatingAdvice: 'Updating...',
      updateAdviceBtn: 'Update Advice with My Answers',
      vcBotBannerBadge: 'Have Questions About This Prescription?',
      vcBotBannerTitle: 'Ask our VC Bot for personalized answers',
      vcBotBannerBody:
        'Our VC Bot already has access to this explanation, your current medicines, and your checkup history—ask about food rules, missed doses, or side effects in English, हिन्दी, or Hinglish.',
      vcBotBannerCta: 'Ask VC Bot Now',
      emptyTitle: 'No prescription explained yet',
      emptyBody: 'Upload a prescription photo above to see a clear English & हिन्दी breakdown.',
    },
    trends: {
      eyebrow: 'PDF & Photo Checkup Comparison',
      title: 'Checkup Trends & Progress',
      subtitle:
        'Drop any PDF lab report or prescription photo below. Your charts update right away so you can see what got better, what is high or low, and download a clean PDF summary.',
      checkingReports: 'Checking Reports...',
      runAnalysis: 'Run Report Analysis',
      createPdf: 'Create PDF Report',
      pieTitle: 'Health Readings Breakdown',
      pieSubtitle: 'Updates dynamically with every checkup report you upload',
      lineTitle: 'Your Health Path Over Time',
      lineSubtitle: 'Tracks improvement across every checkup date',
      directionImproving: 'Overall Direction: Getting Better',
      directionNeedsCare: 'Overall Direction: Needs Care',
      directionSteady: 'Overall Direction: Steady',
      colTest: 'Test / Reading',
      colEarlier: 'Earlier',
      colLatest: 'Latest',
      colLevel: 'Level',
      colMeaning: 'What It Means',
      high: 'High',
      low: 'Low',
      normal: 'Normal',
      askDoctorTitle: 'Things to Ask Your Doctor',
      dailyHabitsTitle: 'Simple Daily Habits That Help',
      uploadTitle: 'Upload Checkup Report',
      uploadSubtitle:
        'One place for any PDF lab report or photo — we read the numbers and update your charts automatically.',
      readingReport: 'Reading your report...',
      extractingSub: 'Extracting readings and updating your charts',
      dropzoneTitle: 'Tap or Drop a Checkup PDF or Photo',
      dropzoneSub: 'Accepts PDF, JPG, PNG, or WebP (up to 12 MB)',
      allCheckupsTitle: 'All Checkups So Far',
      noCheckupsEmpty:
        'No checkup reports uploaded yet. Upload a PDF or photo on the left to start seeing your charts.',
    },
    medicines: {
      eyebrow: 'Daily Medicine Schedule & Reminders',
      title: 'Your Daily Medicines',
      subtitle:
        'Written times, exact quantities, food rules, a quick tick box, and Google Calendar alerts (10 min & 5 min before each dose).',
      calConnected: 'Google Calendar Connected',
      connectCal: 'Connect Google Calendar',
      todaysProgress: "Today's Progress",
      takenSuffix: 'taken',
      listTitle: 'Medicine List',
      allSlot: 'All',
      slots: {
        Morning: 'Morning',
        Afternoon: 'Afternoon',
        Evening: 'Evening',
        Night: 'Night',
      },
      noMedsPrefix: 'No medicines listed',
      timeLabel: 'Time:',
      anytime: 'Anytime',
      calAlertActive: 'Google Calendar alert active (10m & 5m before)',
      calAlertBtn: 'Calendar Alert',
      takenTodayBtn: 'Taken Today',
      tickTakenBtn: 'Tick Taken',
      addTitle: 'Add a Medicine',
      medNameLabel: 'Medicine Name',
      quantityLabel: 'How Much to Take',
      partOfDayLabel: 'Part of Day',
      exactTimeLabel: 'Exact Clock Time',
      foodRuleLabel: 'Food Rule',
      noteLabel: 'Short Note (Optional)',
      saveMedBtn: 'Save Medicine',
      calPromptNote:
        'After saving, we will ask if you want a daily Google Calendar reminder (10 min & 5 min early alerts).',
      calModalEyebrow: 'Google Calendar Reminder',
      calModalTitlePrefix: 'Add daily alert for',
      calModalDescBefore: 'This will create a daily repeating event on your primary Google Calendar at',
      calModalDescAfter: 'with 10-minute and 5-minute before alerts.',
      notNow: 'Not Now',
      addingToCal: 'Preparing Reminder...',
      downloadIcsBtn: 'Download (.ics)',
      confirmAddAlert: 'Open Google Calendar',
    },
    care: {
      eyebrow: 'One-Tap Call & Emergency Message',
      title: 'Care Team & Quick SOS',
      subtitle:
        'Save phone numbers for your doctor, family, or trusted friend so you can call them directly or send a ready-made SOS text anytime.',
      quickSosPrefix: 'Quick SOS to',
      savedNumbersTitle: 'Saved Care Numbers',
      noContactsEmpty: 'No phone numbers saved yet. Add your doctor or a family member on the right.',
      primarySosTag: 'Primary SOS',
      callNow: 'Call Now',
      sendSos: 'Send SOS',
      addTitle: 'Add Care Team Person',
      personNameLabel: 'Person or Doctor Name',
      roleLabel: 'Who They Are (Doctor / Family)',
      phoneLabel: 'Phone Number',
      notesLabel: 'Best Time or Note (Optional)',
      primaryCheckbox: 'Set as main SOS emergency contact',
      savePhoneBtn: 'Save Phone Number',
      sosDialogEyebrow: 'Emergency SOS Message',
      sosDialogSendTo: 'Send to',
      whatHappeningLabel: 'What is happening right now?',
      defaultUrgency: 'Not feeling well and need help right away.',
      readySosLabel: 'Ready-to-send SOS message with your details:',
      copiedText: 'Copied Text',
      copyText: 'Copy Text',
      openSms: 'Open SMS App',
    },
    preferences: {
      title: 'Your Health ID & Settings',
      demoSubtitle: 'Demo mode (saved in this browser).',
      accountSubtitlePrefix: 'Signed in as',
      accountSubtitleSuffix: 'Saved privately to your account.',
      signInGoogle: 'Sign in with Google',
      exitDemo: 'Exit Demo',
      signOut: 'Sign Out',
      languageSectionTitle: 'Website Language',
      languageSectionSub: 'Switch the entire VelaCare website between English and हिन्दी.',
      englishOption: 'English',
      hindiOption: 'हिन्दी (Hindi)',
      calTitle: 'Google Calendar Medicine Alerts',
      calConnectedSub:
        'Connected — new medicine reminders can be added directly with 10-minute and 5-minute alerts.',
      calDisconnectedSub:
        'Connect your Google Calendar once for this session to add daily medicine alerts.',
      calConnectedBtn: 'Calendar Connected',
      calConnectBtn: 'Connect Google Calendar',
      firstName: 'First Name',
      surname: 'Last Name / Surname',
      preferredName: 'Name Shown on Home Greeting',
      age: 'Age',
      dob: 'Date of Birth',
      bloodGroup: 'Blood Group',
      selectOption: 'Select',
      weight: 'Weight',
      height: 'Height',
      feelingNow: 'How You Are Feeling Right Now',
      allergies: 'Medicine or Food Allergies',
      healthFocus: 'Health Focus or Ongoing Issues',
      sosNote: 'Default Emergency SOS Note',
      savedNotice: 'Saved! Your Health Home and VC Bot context have been updated.',
      saving: 'Saving...',
      saveChanges: 'Save Changes',
      changePwdTitle: 'Change Account Password',
      curPwd: 'Current Password',
      newPwd: 'New Password (min 6 characters)',
      confirmPwd: 'Confirm New Password',
      updatingPwd: 'Updating Password...',
      updatePwdBtn: 'Update Password',
      pwdUpdated: 'Your password has been updated.',
    },
  },
  hi: {
    brandSubtitle: 'सरल रोज़मर्रा का स्वास्थ्य और देखभाल साथी',
    loadingSpace: 'आपका VelaCare खुल रहा है...',
    loadingWorkspace: 'आपकी रिपोर्ट, दवाइयाँ और चैट लोड हो रही हैं...',
    nav: {
      home: 'होम',
      vcbot: 'VC Bot',
      vcbotMobile: 'VC Bot',
      explainer: 'प्रिस्क्रिप्शन',
      explainerMobile: 'दवा समझें',
      trends: 'रिपोर्ट ग्राफ़',
      medicines: 'दवाइयाँ',
      medicinesMobile: 'दवा',
      care: 'केयर टीम',
      careMobile: 'SOS',
      profileFallback: 'मेरी प्रोफ़ाइल',
    },
    langToggle: {
      en: 'EN',
      hi: 'हिं',
      label: 'वेबसाइट की भाषा बदलें',
    },
    auth: {
      headerSubtitle: 'सरल रोज़मर्रा का स्वास्थ्य और देखभाल साथी',
      passwordRecovery: 'पासवर्ड रीसेट',
      welcomeBack: 'वापसी पर स्वागत है',
      createHealthAccount: 'अपना हेल्थ अकाउंट बनाएँ',
      resetPasswordTitle: 'नया पासवर्ड सेट करें',
      signInTitle: 'अपने केयर स्पेस में साइन इन करें',
      signUpTitle: 'साइन अप करें और हेल्थ आईडी बनाएँ',
      signIn: 'साइन इन',
      signUp: 'साइन अप',
      passwordLogin: 'पासवर्ड लॉगिन',
      googleAccount: 'Google अकाउंट',
      forgotHelper:
        'अपना रजिस्टर्ड ईमेल या लॉगिन आईडी डालें — हम नया पासवर्ड बनाने के लिए 6 अंकों का कोड भेजेंगे।',
      emailOrLoginId: 'ईमेल या लॉगिन आईडी',
      sendCode: '6 अंकों का ईमेल कोड भेजें',
      sendingCode: 'कोड भेजा जा रहा है...',
      back: 'वापस',
      enterCodeSentTo: 'इस ईमेल पर भेजा गया 6 अंकों का कोड डालें:',
      sixDigitCode: '6 अंकों का ईमेल कोड',
      newPasswordMin6: 'नया पासवर्ड (कम से कम 6 अक्षर)',
      saveNewPassword: 'नया पासवर्ड सेव करें',
      updatingPassword: 'पासवर्ड अपडेट हो रहा है...',
      passwordMin6: 'पासवर्ड (कम से कम 6 अक्षर)',
      forgotPassword: 'पासवर्ड भूल गए?',
      enterPasswordPlaceholder: 'अपना पासवर्ड लिखें',
      creatingAccount: 'अकाउंट बन रहा है...',
      signingIn: 'साइन इन हो रहा है...',
      createAccountCta: 'अकाउंट बनाएँ और हेल्थ आईडी भरें',
      signInWithPasswordCta: 'पासवर्ड से साइन इन करें',
      signUpFootnote: 'आपका पासवर्ड सुरक्षित रहता है। अगले पेज पर अपनी हेल्थ आईडी भरें।',
      signInFootnote: 'अपने सेव किए गए रिपोर्ट और दवाइयाँ खोलने के लिए साइन इन करें।',
      googleSignUpText:
        'Google से साइन इन करें, फिर अपना नाम, उम्र, जन्मतिथि, ब्लड ग्रुप, वज़न और लंबाई भरें।',
      googleSignInText:
        'अपने प्रिस्क्रिप्शन, दवाइयाँ, चैट और केयर टीम खोलने के लिए Google से साइन इन करें।',
      connectingGoogle: 'Google अकाउंट जुड़ रहा है...',
      googleSignUpBtn: 'Google से साइन अप करें और हेल्थ आईडी बनाएँ',
      googleSignInBtn: 'Google से साइन इन करें',
      feature1: 'अपनी रिपोर्ट और दवाइयों के साथ कभी भी VC Bot से बात करें',
      feature2: 'डॉक्टर के पर्चे को सरल हिन्दी या English में पढ़ें और सुनें',
      feature3: 'रोज़ाना दवाई टिक, Google Calendar रिमाइंडर और तुरंत SOS संपर्क',
      tryNewHealthId: 'नया हेल्थ आईडी सेटअप देखें',
      exploreDemo: 'डेमो स्पेस देखें',
      heroOverlay: 'स्पष्ट चार्ट, आसान भाषा में जानकारी और आपका VC Bot — सब एक जगह।',
      heroFallbackTitle: 'सरल और शांत स्वास्थ्य रिकॉर्ड',
      heroFallbackDesc: 'अपनी रिपोर्ट, दवाइयाँ और संपर्क सुरक्षित रखने के लिए पासवर्ड या Google से साइन इन करें।',
      footerLeft: 'VelaCare पर्सनल केयर हेल्पर',
      footerRight: 'रोज़ाना की समझ और देखभाल के लिए — बड़े स्वास्थ्य निर्णय हमेशा डॉक्टर से पूछकर लें।',
    },
    onboarding: {
      backToLogin: 'लॉगिन पर वापस जाएँ',
      signOut: 'साइन आउट',
      stepBadge: 'चरण 2 / 2 · पर्सनल हेल्थ आईडी',
      title: 'अपनी पर्सनल हेल्थ आईडी सेट करें',
      subtitle:
        'एक बार अपनी मुख्य जानकारी भर दें ताकि VC Bot, प्रिस्क्रिप्शन सलाह और SOS संदेश आपके हिसाब से बनें। आप सेटिंग्स में कभी भी बदलाव कर सकते हैं।',
      requiredDetails: 'ज़रूरी जानकारी',
      firstName: 'पहला नाम',
      surname: 'उपनाम / सरनेम',
      age: 'उम्र',
      dob: 'जन्मतिथि',
      bloodGroup: 'ब्लड ग्रुप',
      selectBloodGroup: 'ब्लड ग्रुप चुनें',
      optionalHeading: 'शरीर की जानकारी और अभी कैसा लग रहा है (वैकल्पिक — बाद में बदल सकते हैं)',
      weight: 'वज़न',
      height: 'लंबाई',
      botheringRightNow: 'अभी आपको क्या परेशानी हो रही है?',
      allergies: 'दवा या खाने से एलर्जी',
      longTermIssues: 'पहले से कोई स्वास्थ्य समस्या (यदि हो)',
      savingHealthId: 'हेल्थ आईडी सेव हो रही है...',
      finishCta: 'हेल्थ आईडी पूरी करें और होम खोलें',
      requiredError: 'कृपया ज़रूरी जानकारी भरें: पहला नाम, सरनेम, उम्र, जन्मतिथि और ब्लड ग्रुप।',
    },
    home: {
      eyebrow: 'आपका हेल्थ होम',
      hey: 'नमस्ते',
      ageLabel: 'उम्र',
      dobLabel: 'जन्मतिथि',
      bloodLabel: 'ब्लड',
      weightLabel: 'वज़न',
      heightLabel: 'लंबाई',
      noAllergies: 'कोई एलर्जी दर्ज नहीं',
      allergiesPrefix: 'एलर्जी:',
      feelingPrefix: 'अभी महसूस हो रहा है:',
      focusPrefix: 'स्वास्थ्य ध्यान:',
      askVcBot: 'VC Bot से पूछें',
      medicineExplainer: 'प्रिस्क्रिप्शन समझें',
      editProfile: 'प्रोफ़ाइल बदलें',
      pieTitle: 'आपके स्वास्थ्य की स्थिति',
      pieSubtitle: 'सामान्य रीडिंग बनाम ध्यान देने योग्य हिस्से',
      lineTitle: 'स्वास्थ्य में बदलाव का ग्राफ़',
      lineSubtitle: 'पहले चेकअप से लेकर ताज़ा रिपोर्ट तक की प्रगति',
      medicinesTile: 'दवाइयाँ',
      takenTodaySuffix: 'आज ली गई',
      savedExplanationsTile: 'सेव की गई सलाह',
      uploadRxHint: 'पर्चा अपलोड करें',
      checkupReportsTile: 'चेकअप रिपोर्ट्स',
      tapCompareHint: 'रिपोर्ट तुलना देखें',
      addPdfPhotoHint: 'PDF या फोटो जोड़ें',
      careTeamTile: 'केयर टीम',
      oneTapSosHint: 'एक टैप कॉल और SOS',
      saveContactHint: 'नंबर सेव करें',
      latestRxHeading: 'आख़िरी प्रिस्क्रिप्शन की सरल जानकारी',
      latestRxEmptySub: 'सरल शब्दों में समझने के लिए किसी भी पर्चे की फोटो लें',
      openExplainer: 'प्रिस्क्रिप्शन खोलें',
      whatItIs: 'समस्या क्या है',
      simpleSteps: 'आप अपनी तरफ़ से क्या करें',
      emptyRxText:
        'किसी भी प्रिस्क्रिप्शन की फोटो अपलोड करें और सरल हिन्दी या English में कारण, बचाव और घरेलू उपाय जानें।',
      explainRxBtn: 'प्रिस्क्रिप्शन समझाएँ',
      shortcutChatTitle: 'VC Bot से बात करें',
      shortcutChatSub: 'अपनी रिपोर्ट के आधार पर पूछें',
      shortcutTrendsTitle: 'रिपोर्ट तुलना और PDF',
      shortcutTrendsSub: 'PDF/फोटो जोड़ें और रिपोर्ट डाउनलोड करें',
      shortcutCareTitle: 'केयर टीम और SOS',
      shortcutCareSub: 'तुरंत कॉल और इमरजेंसी SMS',
    },
    charts: {
      emptyPie: 'अपने स्वास्थ्य का चार्ट देखने के लिए पहला चेकअप या पर्चा अपलोड करें।',
      totalSignals: 'कुल रीडिंग',
      emptyLine: 'समय के साथ बदलाव देखने के लिए ट्रेंड्स टैब में चेकअप रिपोर्ट जोड़ें।',
      pointsOverall: 'अंक कुल बदलाव',
      balanceScore: 'संतुलन स्कोर:',
      sliceLabels: {
        'In Healthy Range': 'सामान्य सीमा में',
        'Higher Than Usual': 'सामान्य से ज़्यादा',
        'Lower Than Usual': 'सामान्य से कम',
        'Healthy & Improving': 'स्वस्थ और बेहतर',
        'Needs Watching': 'ध्यान देने योग्य',
        'Active Care Plans': 'चालू देखभाल योजना',
      },
    },
    vcbot: {
      eyebrow: 'पर्सनल हेल्थ हेल्पर · आपकी रिपोर्ट और दवाइयाँ पढ़ता है',
      title: 'VC Bot',
      subtitle:
        'दूसरा टैब खोलने पर भी आपकी चैट बैकग्राउंड में चलती रहेगी। वेबसाइट बंद करके दोबारा खोलने पर नई चैट खुलेगी और पुरानी चैट History में रहेंगी।',
      autoLang: 'ऑटो',
      englishLang: 'English',
      hindiLang: 'हिन्दी',
      historyTitle: 'चैट इतिहास',
      newChat: 'नई चैट',
      historyEmpty: 'VC Bot के साथ आपकी पुरानी बातचीत यहाँ अपने आप सेव रहती है।',
      msgsLabel: 'संदेश',
      savedConversation: 'सेव की गई बातचीत',
      freshSession: 'सक्रिय सत्र',
      askAnythingPrefix: 'कुछ भी पूछें,',
      friendFallback: 'दोस्त',
      medsWord: 'दवाइयाँ',
      reportsLinkedWord: 'रिपोर्ट जुड़ी हैं',
      introBeforeMeds: 'नमस्ते',
      introBetweenMedsRx: 'दवाइयाँ',
      introBetweenRxChk: 'प्रिस्क्रिप्शन',
      introAfterChk:
        'चेकअप रिपोर्ट दिख रही हैं। आप English, हिन्दी या Hinglish (जैसे "bhai kesa h" या "dawai kab leni hai") में कुछ भी पूछ सकते हैं।',
      quickQuestionsLabel: 'पूछने के लिए झटपट सवाल:',
      starterPrompts: [
        'मेरी अभी की दवाइयों और रिपोर्ट का आसान मतलब बताएं',
        'आज मुझे कौन-सी दवाई कब और कैसे लेनी है?',
        'जल्दी ठीक होने के लिए खाने-पीने और आराम के क्या उपाय करें?',
        'Explain my latest checkup reports in simple words',
      ],
      listen: 'सुनें',
      stop: 'रोकें',
      thinking: 'VC Bot जवाब तैयार कर रहा है...',
      inputPlaceholderEn: 'English या Hinglish में VC Bot से कुछ भी पूछें...',
      inputPlaceholderHi: 'अपना सवाल लिखें (जैसे: मेरी रिपोर्ट क्या कहती है?)...',
      send: 'भेजें',
      hinglishTip: 'सुझाव: आप English, हिन्दी या Hinglish में लिख सकते हैं — आवाज़ हर शब्द साफ बोलेगी।',
    },
    explainer: {
      eyebrow: 'सरल हिन्दी और English · हर सेक्शन को अलग या पूरा एक साथ सुनें',
      title: 'प्रिस्क्रिप्शन समझें',
      subtitle:
        'किसी भी डॉक्टर के पर्चे की फोटो अपलोड करें और जानें समस्या क्या है, यह क्यों हुई, इसे बढ़ने से कैसे रोकें और डॉक्टर व घर पर क्या करें।',
      useCamera: 'कैमरा खोलें',
      uploadPhoto: 'फोटो अपलोड करें',
      loadSampleRx: 'सैंपल पर्चा देखें',
      holdSteady: 'पर्चे को कैमरे के सामने स्थिर रखें।',
      cancel: 'रद्द करें',
      capturePhoto: 'फोटो लें',
      noPhotoChosen: 'अभी कोई पर्चा फोटो नहीं चुना गया है',
      noPhotoHint: 'ऊपर कैमरा खोलें, फोटो अपलोड करें या सैंपल पर्चा चुनें।',
      cardHeading: 'तेज़ और सरल भाषा में विवरण',
      cardBody:
        'फोटो तेज़ी से पढ़ने के लिए अपने आप ऑप्टिमाइज़ हो जाती है। हर सेक्शन के लिए अलग "सुनें" बटन और पूरा सुनने का विकल्प मौजूद है।',
      readingRx: 'पर्चा पढ़ा जा रहा है...',
      explainRxBtn: 'इस पर्चे को समझाएँ',
      savedHeading: 'सेव किए गए पर्चे',
      listenAll: 'पूरा सुनें',
      listenHeader: 'शीर्षक सुनें',
      listenSection: 'सुनें',
      stop: 'रोकें',
      section1Title: '1. समस्या क्या है',
      section2Title: '2. यह क्यों हुआ',
      section3Title: '3. इसे बढ़ने से कैसे रोकें और क्या न करें',
      section4ATitle: '4A. डॉक्टर के अनुसार क्या करें',
      section4BTitle: '4B. आप अपनी तरफ़ से घर पर क्या करें',
      fallbackPrevention1: 'डॉक्टर के कहने के बिना दवा का कोर्स बीच में बंद न करें।',
      fallbackPrevention2: 'जब तक ठीक न हों, डॉक्टर द्वारा बताए परहेज का पालन करें।',
      medicinesFoundTitle: 'पर्चे में मिली दवाइयाँ',
      medicinesFoundSub: 'इन्हें सीधे अपनी दवाइयों की सूची में जोड़ें।',
      saveToMedicines: 'मेरी दवाइयों में सेव करें',
      quickCheckInLabel: 'आपके लिए छोटे सवाल:',
      feelPlaceholder: 'अभी कैसा महसूस हो रहा है लिखें, ताकि और सटीक सलाह मिल सके...',
      updatingAdvice: 'अपडेट हो रहा है...',
      updateAdviceBtn: 'मेरे जवाब से सलाह अपडेट करें',
      vcBotBannerBadge: 'इस पर्चे से जुड़ा कोई सवाल है?',
      vcBotBannerTitle: 'व्यक्तिगत जवाब के लिए हमारे VC Bot से पूछें',
      vcBotBannerBody:
        'हमारे VC Bot के पास आपका यह पर्चा, आपकी सभी दवाइयाँ और पुरानी रिपोर्ट की जानकारी पहले से है — खाने के नियम, छूटी खुराक या किसी भी सवाल के लिए सीधे VC Bot से पूछें।',
      vcBotBannerCta: 'VC Bot से पूछें',
      emptyTitle: 'अभी कोई प्रिस्क्रिप्शन नहीं समझाया गया है',
      emptyBody: 'सरल हिन्दी और English में पूरा विवरण देखने के लिए ऊपर पर्चे की फोटो अपलोड करें।',
    },
    trends: {
      eyebrow: 'PDF और फोटो चेकअप तुलना',
      title: 'चेकअप रिपोर्ट और प्रगति',
      subtitle:
        'कोई भी PDF लैब रिपोर्ट या फोटो नीचे डालें। चार्ट अपने आप अपडेट होंगे ताकि आप देख सकें कि क्या सुधरा है, क्या बढ़ा या घटा है, और PDF डाउनलोड कर सकें।',
      checkingReports: 'रिपोर्ट जाँची जा रही हैं...',
      runAnalysis: 'रिपोर्ट विश्लेषण चलाएँ',
      createPdf: 'PDF रिपोर्ट बनाएँ',
      pieTitle: 'स्वास्थ्य रीडिंग का ब्यौरा',
      pieSubtitle: 'हर नई रिपोर्ट अपलोड करने पर अपने आप बदलता है',
      lineTitle: 'समय के साथ आपका स्वास्थ्य मार्ग',
      lineSubtitle: 'हर चेकअप तारीख़ के बीच सुधार दिखाता है',
      directionImproving: 'कुल दिशा: सुधार हो रहा है',
      directionNeedsCare: 'कुल दिशा: ध्यान देने की ज़रूरत है',
      directionSteady: 'कुल दिशा: स्थिति स्थिर है',
      colTest: 'जाँच / रीडिंग',
      colEarlier: 'पहले',
      colLatest: 'ताज़ा',
      colLevel: 'स्तर',
      colMeaning: 'इसका सरल मतलब',
      high: 'ज़्यादा',
      low: 'कम',
      normal: 'सामान्य',
      askDoctorTitle: 'डॉक्टर से पूछने लायक बातें',
      dailyHabitsTitle: 'रोज़मर्रा की मददगार आदतें',
      uploadTitle: 'चेकअप रिपोर्ट अपलोड करें',
      uploadSubtitle:
        'किसी भी PDF लैब रिपोर्ट या फोटो के लिए एक ही जगह — हम नंबर पढ़कर आपके चार्ट तुरंत अपडेट कर देते हैं।',
      readingReport: 'आपकी रिपोर्ट पढ़ी जा रही है...',
      extractingSub: 'रीडिंग निकाली जा रही हैं और चार्ट अपडेट हो रहे हैं',
      dropzoneTitle: 'चेकअप PDF या फोटो चुनें या यहाँ छोड़ें',
      dropzoneSub: 'PDF, JPG, PNG या WebP स्वीकार्य (12 MB तक)',
      allCheckupsTitle: 'अब तक के सभी चेकअप',
      noCheckupsEmpty:
        'अभी कोई चेकअप रिपोर्ट अपलोड नहीं हुई है। चार्ट देखने के लिए बाईं ओर PDF या फोटो अपलोड करें।',
    },
    medicines: {
      eyebrow: 'रोज़ाना की दवाई समय-सारणी और अलर्ट',
      title: 'आपकी रोज़ की दवाइयाँ',
      subtitle:
        'कब लेना है, कितनी मात्रा लेनी है, खाने के नियम, आज लेने का टिक बॉक्स और Google Calendar रिमाइंडर।',
      calConnected: 'Google Calendar जुड़ा है',
      connectCal: 'Google Calendar जोड़ें',
      todaysProgress: 'आज की प्रगति',
      takenSuffix: 'ली गई',
      listTitle: 'दवाइयों की सूची',
      allSlot: 'सभी',
      slots: {
        Morning: 'सुबह',
        Afternoon: 'दोपहर',
        Evening: 'शाम',
        Night: 'रात',
      },
      noMedsPrefix: 'इस समय के लिए कोई दवाई दर्ज नहीं है',
      timeLabel: 'समय:',
      anytime: 'कभी भी',
      calAlertActive: 'Google Calendar अलर्ट चालू (10 मिनट और 5 मिनट पहले)',
      calAlertBtn: 'कैलेंडर अलर्ट',
      takenTodayBtn: 'आज ले ली',
      tickTakenBtn: 'ले ली टिक करें',
      addTitle: 'नई दवाई जोड़ें',
      medNameLabel: 'दवाई का नाम',
      quantityLabel: 'कितनी मात्रा लेनी है',
      partOfDayLabel: 'दिन का समय',
      exactTimeLabel: 'सही घड़ी का समय',
      foodRuleLabel: 'खाने से पहले / बाद',
      noteLabel: 'छोटा नोट (वैकल्पिक)',
      saveMedBtn: 'दवाई सेव करें',
      calPromptNote:
        'सेव करने के बाद हम पूछेंगे कि क्या आप Google Calendar पर रोज़ का अलर्ट जोड़ना चाहते हैं।',
      calModalEyebrow: 'Google Calendar रिमाइंडर',
      calModalTitlePrefix: 'क्या इसके लिए रोज़ का अलर्ट जोड़ें:',
      calModalDescBefore: 'यह आपके Google Calendar पर रोज़ सुबह/निर्धारित समय पर इवेंट बनाएगा:',
      calModalDescAfter: 'जिसमें 10 मिनट और 5 मिनट पहले के रिमाइंडर होंगे।',
      notNow: 'अभी नहीं',
      addingToCal: 'रिमाइंडर तैयार हो रहा है...',
      downloadIcsBtn: 'फ़ाइल डाउनलोड (.ics)',
      confirmAddAlert: 'Google Calendar खोलें',
    },
    care: {
      eyebrow: 'एक टैप कॉल और इमरजेंसी संदेश',
      title: 'केयर टीम और तुरंत SOS',
      subtitle:
        'अपने डॉक्टर, परिवार या भरोसेमंद दोस्त का नंबर सेव करें ताकि ज़रूरत पड़ने पर सीधे कॉल कर सकें या तैयार SOS मैसेज भेज सकें।',
      quickSosPrefix: 'तुरंत SOS भेजें:',
      savedNumbersTitle: 'सेव किए गए नंबर',
      noContactsEmpty: 'अभी कोई नंबर सेव नहीं है। दाईं ओर डॉक्टर या परिवार का नंबर जोड़ें।',
      primarySosTag: 'मुख्य SOS',
      callNow: 'अभी कॉल करें',
      sendSos: 'SOS भेजें',
      addTitle: 'केयर टीम सदस्य जोड़ें',
      personNameLabel: 'व्यक्ति या डॉक्टर का नाम',
      roleLabel: 'रिश्ता / भूमिका (डॉक्टर / परिवार)',
      phoneLabel: 'फ़ोन नंबर',
      notesLabel: 'बात करने का सही समय या नोट (वैकल्पिक)',
      primaryCheckbox: 'मुख्य इमरजेंसी SOS संपर्क बनाएँ',
      savePhoneBtn: 'फ़ोन नंबर सेव करें',
      sosDialogEyebrow: 'इमरजेंसी SOS संदेश',
      sosDialogSendTo: 'संदेश भेजें:',
      whatHappeningLabel: 'अभी क्या परेशानी हो रही है?',
      defaultUrgency: 'तबीयत ठीक नहीं लग रही है, कृपया तुरंत मदद करें।',
      readySosLabel: 'आपकी जानकारी के साथ तैयार SOS संदेश:',
      copiedText: 'कॉपी हो गया',
      copyText: 'संदेश कॉपी करें',
      openSms: 'SMS ऐप खोलें',
    },
    preferences: {
      title: 'आपकी हेल्थ आईडी और सेटिंग्स',
      demoSubtitle: 'डेमो मोड (इस ब्राउज़र में सेव)।',
      accountSubtitlePrefix: 'लॉगिन अकाउंट:',
      accountSubtitleSuffix: 'आपके अकाउंट में निजी रूप से सुरक्षित।',
      signInGoogle: 'Google से साइन इन करें',
      exitDemo: 'डेमो बंद करें',
      signOut: 'साइन आउट',
      languageSectionTitle: 'वेबसाइट की भाषा',
      languageSectionSub: 'पूरी VelaCare वेबसाइट को English और हिन्दी के बीच बदलें।',
      englishOption: 'English',
      hindiOption: 'हिन्दी (Hindi)',
      calTitle: 'Google Calendar दवाई अलर्ट',
      calConnectedSub: 'जुड़ा हुआ है — नई दवाइयों पर 10 और 5 मिनट पहले का रिमाइंडर जोड़ा जा सकता है।',
      calDisconnectedSub: 'दवाई के रोज़ाना अलर्ट जोड़ने के लिए Google Calendar जोड़ें।',
      calConnectedBtn: 'Calendar जुड़ा है',
      calConnectBtn: 'Google Calendar जोड़ें',
      firstName: 'पहला नाम',
      surname: 'उपनाम / सरनेम',
      preferredName: 'होम पेज पर दिखने वाला नाम',
      age: 'उम्र',
      dob: 'जन्मतिथि',
      bloodGroup: 'ब्लड ग्रुप',
      selectOption: 'चुनें',
      weight: 'वज़न',
      height: 'लंबाई',
      feelingNow: 'अभी कैसा महसूस हो रहा है',
      allergies: 'दवा या खाने से एलर्जी',
      healthFocus: 'स्वास्थ्य ध्यान या पुरानी समस्या',
      sosNote: 'डिफ़ॉल्ट इमरजेंसी SOS नोट',
      savedNotice: 'सेव हो गया! आपका होम पेज और VC Bot जानकारी अपडेट हो गई है।',
      saving: 'सेव हो रहा है...',
      saveChanges: 'बदलाव सेव करें',
      changePwdTitle: 'अकाउंट पासवर्ड बदलें',
      curPwd: 'मौजूदा पासवर्ड',
      newPwd: 'नया पासवर्ड (कम से कम 6 अक्षर)',
      confirmPwd: 'नया पासवर्ड दोबारा लिखें',
      updatingPwd: 'पासवर्ड बदल रहा है...',
      updatePwdBtn: 'पासवर्ड अपडेट करें',
      pwdUpdated: 'आपका पासवर्ड अपडेट हो गया है।',
    },
  },
};
