import type { ComponentProps } from "react";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import {
  Add01Icon,
  Alert02Icon,
  AlarmClockIcon,
  AlertCircleIcon,
  ArrowDown01Icon,
  ArrowUp02Icon,
  StopIcon,
  ArrowDown02Icon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  ArrowRight02Icon,
  ArrowUp01Icon,
  ArrowUpRight01Icon,
  Attachment01Icon,
  Award01Icon,
  BookOpen01Icon,
  Building03Icon,
  Calendar03Icon,
  CalendarAdd01Icon,
  CalendarCheckIn01Icon,
  CalendarRemove01Icon,
  Cancel01Icon,
  CancelCircleIcon,
  ChampionIcon,
  ChartIncreaseIcon,
  CheckListIcon,
  CheckmarkBadge01Icon,
  CheckmarkCircle02Icon,
  CircleIcon,
  Clock01Icon,
  CommandLineIcon,
  ComputerIcon,
  Copy01Icon,
  CrownIcon,
  DashboardSquare01Icon,
  Delete02Icon,
  Download01Icon,
  File01Icon,
  Folder01Icon,
  FolderAddIcon,
  GithubIcon,
  HandPointingRight01Icon,
  HelpCircleIcon,
  Home01Icon,
  Image01Icon,
  ImageAdd01Icon,
  InboxIcon,
  InformationCircleIcon,
  Key01Icon,
  Link01Icon,
  LinkSquare02Icon,
  LiveStreaming02Icon,
  Loading03Icon,
  Logout01Icon,
  Mail01Icon,
  Medal01Icon,
  Megaphone01Icon,
  Message01Icon,
  Moon02Icon,
  Mortarboard01Icon,
  MusicNote01Icon,
  Notification01Icon,
  PaintBoardIcon,
  PencilEdit01Icon,
  PencilEdit02Icon,
  PinIcon,
  PlayIcon,
  RefreshIcon,
  Search01Icon,
  SecurityCheckIcon,
  SecurityWarningIcon,
  SentIcon,
  Settings01Icon,
  Settings02Icon,
  Share01Icon,
  Share08Icon,
  SparklesIcon,
  SquareLock02Icon,
  StarIcon,
  Sun03Icon,
  Tag01Icon,
  TaskDaily01Icon,
  Tick02Icon,
  UnavailableIcon,
  UserAdd01Icon,
  UserGroupIcon,
  UserIcon,
  UserRemove01Icon,
  UserSettings01Icon,
  Video01Icon,
  Video02Icon,
  ViewIcon,
  ViewOffIcon,
  SidebarLeftIcon,
  MoreHorizontalIcon,
  FilterHorizontalIcon,
  DragDropVerticalIcon,
  Book02Icon,
  AiChat02Icon,
  ArrowTurnBackwardIcon,
  Presentation01Icon,
  Wallet01Icon,
  Invoice03Icon,
  Cash01Icon,
  MoneyReceive01Icon,
  NoteEditIcon,
  PrinterIcon,
  UserCheck01Icon,
  Idea01Icon,
  SaveIcon,
  WhatsappIcon,
} from "@hugeicons/core-free-icons";

/**
 * The app's single icon vocabulary (Hugeicons free set, MIT).
 *
 * Every component in the app imports icons from here, never from an icon
 * package directly. That keeps the look consistent and makes the icon set a
 * one-file decision: swap the imports below and nothing else changes.
 *
 * Exports keep the names the codebase already used (Bell, Trash2, …) so moving
 * a file over is an import change, not a JSX rewrite.
 *
 * Defaults: `currentColor`, a 1.75 stroke (a touch finer than the usual 2,
 * which reads more refined at small sizes), and size taken from CSS classes
 * such as `h-4 w-4`. Safe in Server Components: no hooks, no client directive.
 */

export type IconProps = Omit<ComponentProps<typeof HugeiconsIcon>, "icon">;
export type AppIcon = ((props: IconProps) => React.JSX.Element) & { displayName?: string };

function icon(svg: IconSvgElement, name: string): AppIcon {
  const Component: AppIcon = (props: IconProps) => (
    <HugeiconsIcon icon={svg} strokeWidth={1.75} {...props} />
  );
  Component.displayName = name;
  return Component;
}

// ---- Navigation & layout ---------------------------------------------------
export const Home = icon(Home01Icon, "Home");
export const LayoutGrid = icon(DashboardSquare01Icon, "LayoutGrid");
export const PanelLeft = icon(SidebarLeftIcon, "PanelLeft");
export const ChevronDown = icon(ArrowDown01Icon, "ChevronDown");
export const ArrowDown = icon(ArrowDown02Icon, "ArrowDown");
export const ArrowUp = icon(ArrowUp02Icon, "ArrowUp");
export const Stop = icon(StopIcon, "Stop");

export const ChevronLeft = icon(ArrowLeft01Icon, "ChevronLeft");
export const ChevronRight = icon(ArrowRight01Icon, "ChevronRight");
export const ChevronUp = icon(ArrowUp01Icon, "ChevronUp");
export const ArrowRight = icon(ArrowRight02Icon, "ArrowRight");
export const ArrowUpRight = icon(ArrowUpRight01Icon, "ArrowUpRight");
export const ExternalLink = icon(LinkSquare02Icon, "ExternalLink");
export const MoreHorizontal = icon(MoreHorizontalIcon, "MoreHorizontal");
export const Search = icon(Search01Icon, "Search");
export const Filter = icon(FilterHorizontalIcon, "Filter");
export const GripVertical = icon(DragDropVerticalIcon, "GripVertical");
export const Undo = icon(ArrowTurnBackwardIcon, "Undo");

// ---- Actions ---------------------------------------------------------------
export const Plus = icon(Add01Icon, "Plus");
export const X = icon(Cancel01Icon, "X");
export const Check = icon(Tick02Icon, "Check");
export const Copy = icon(Copy01Icon, "Copy");
export const Download = icon(Download01Icon, "Download");
export const Pencil = icon(PencilEdit01Icon, "Pencil");
export const PenLine = icon(PencilEdit02Icon, "PenLine");
export const PencilLine = icon(PencilEdit02Icon, "PencilLine");
export const Trash2 = icon(Delete02Icon, "Trash2");
export const RefreshCw = icon(RefreshIcon, "RefreshCw");
export const Send = icon(SentIcon, "Send");
export const Share = icon(Share01Icon, "Share");
export const Share2 = icon(Share08Icon, "Share2");
export const Pin = icon(PinIcon, "Pin");
export const Paperclip = icon(Attachment01Icon, "Paperclip");
export const Link2 = icon(Link01Icon, "Link2");
export const Eye = icon(ViewIcon, "Eye");
export const EyeOff = icon(ViewOffIcon, "EyeOff");
export const Loader2 = icon(Loading03Icon, "Loader2");
export const LogOut = icon(Logout01Icon, "LogOut");
export const Settings = icon(Settings01Icon, "Settings");
export const Settings2 = icon(Settings02Icon, "Settings2");

// ---- Classroom content -----------------------------------------------------
export const BookOpen = icon(BookOpen01Icon, "BookOpen");
export const Book = icon(Book02Icon, "Book");
export const GraduationCap = icon(Mortarboard01Icon, "GraduationCap");
export const ClipboardList = icon(TaskDaily01Icon, "ClipboardList");
export const ListChecks = icon(CheckListIcon, "ListChecks");
export const Megaphone = icon(Megaphone01Icon, "Megaphone");
export const FileText = icon(File01Icon, "FileText");
export const FolderOpen = icon(Folder01Icon, "FolderOpen");
export const FolderPlus = icon(FolderAddIcon, "FolderPlus");
export const Film = icon(Video01Icon, "Film");
export const Video = icon(Video02Icon, "Video");
export const Play = icon(PlayIcon, "Play");
export const Music = icon(MusicNote01Icon, "Music");
export const Image = icon(Image01Icon, "Image");
export const ImageIcon = icon(Image01Icon, "ImageIcon");
export const ImagePlus = icon(ImageAdd01Icon, "ImagePlus");
export const Tag = icon(Tag01Icon, "Tag");
export const Inbox = icon(InboxIcon, "Inbox");
export const MessageSquare = icon(Message01Icon, "MessageSquare");
export const Sparkles = icon(SparklesIcon, "Sparkles");
export const Assistant = icon(AiChat02Icon, "Assistant");

// ---- Time & schedule -------------------------------------------------------
export const Clock = icon(Clock01Icon, "Clock");
export const AlarmClock = icon(AlarmClockIcon, "AlarmClock");
export const CalendarClock = icon(Calendar03Icon, "CalendarClock");
export const CalendarPlus = icon(CalendarAdd01Icon, "CalendarPlus");
export const CalendarCheck2 = icon(CalendarCheckIn01Icon, "CalendarCheck2");
export const CalendarX2 = icon(CalendarRemove01Icon, "CalendarX2");
export const Radio = icon(LiveStreaming02Icon, "Radio");

// ---- Status ----------------------------------------------------------------
export const Circle = icon(CircleIcon, "Circle");
export const CheckCircle2 = icon(CheckmarkCircle02Icon, "CheckCircle2");
export const XCircle = icon(CancelCircleIcon, "XCircle");
export const CircleAlert = icon(AlertCircleIcon, "CircleAlert");
export const AlertTriangle = icon(Alert02Icon, "AlertTriangle");
export const Info = icon(InformationCircleIcon, "Info");
export const HelpCircle = icon(HelpCircleIcon, "HelpCircle");
export const Ban = icon(UnavailableIcon, "Ban");
export const Lock = icon(SquareLock02Icon, "Lock");
export const ShieldCheck = icon(SecurityCheckIcon, "ShieldCheck");
export const ShieldAlert = icon(SecurityWarningIcon, "ShieldAlert");
export const BadgeCheck = icon(CheckmarkBadge01Icon, "BadgeCheck");

// ---- Progress & recognition ------------------------------------------------
export const Award = icon(Award01Icon, "Award");
export const Medal = icon(Medal01Icon, "Medal");
export const Trophy = icon(ChampionIcon, "Trophy");
export const Crown = icon(CrownIcon, "Crown");
export const Star = icon(StarIcon, "Star");
export const TrendingUp = icon(ChartIncreaseIcon, "TrendingUp");

// ---- People & account ------------------------------------------------------
export const User = icon(UserIcon, "User");
export const Users = icon(UserGroupIcon, "Users");
export const UserPlus = icon(UserAdd01Icon, "UserPlus");
export const UserMinus = icon(UserRemove01Icon, "UserMinus");
export const UserCog = icon(UserSettings01Icon, "UserCog");
export const Hand = icon(HandPointingRight01Icon, "Hand");
export const Mail = icon(Mail01Icon, "Mail");
export const Bell = icon(Notification01Icon, "Bell");
export const KeyRound = icon(Key01Icon, "KeyRound");
export const Building2 = icon(Building03Icon, "Building2");
export const Presentation = icon(Presentation01Icon, "Presentation");
export const UserCheck = icon(UserCheck01Icon, "UserCheck");
export const Save = icon(SaveIcon, "Save");

// ---- Fees & family notes ---------------------------------------------------
export const Wallet = icon(Wallet01Icon, "Wallet");
export const Receipt = icon(Invoice03Icon, "Receipt");
export const Cash = icon(Cash01Icon, "Cash");
export const MoneyIn = icon(MoneyReceive01Icon, "MoneyIn");
export const NotePen = icon(NoteEditIcon, "NotePen");
export const Printer = icon(PrinterIcon, "Printer");
export const Idea = icon(Idea01Icon, "Idea");
/** The WhatsApp glyph, only on buttons that open WhatsApp. */
export const WhatsApp = icon(WhatsappIcon, "WhatsApp");

// ---- Appearance & system ---------------------------------------------------
export const Sun = icon(Sun03Icon, "Sun");
export const Moon = icon(Moon02Icon, "Moon");
export const Monitor = icon(ComputerIcon, "Monitor");
export const Palette = icon(PaintBoardIcon, "Palette");
export const Terminal = icon(CommandLineIcon, "Terminal");
export const Github = icon(GithubIcon, "Github");
