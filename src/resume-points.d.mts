export interface ResumePoint {start:number; end:number; text:string; organization:string; role?:string; project?:string; setting:'work'|'campus'|'other'}
export function professionalProjectName(point:ResumePoint): string
export function resumePoints(source:string): ResumePoint[]
export function selectedResumePoints(source:string, selection?: {start:number;end:number}[]): ResumePoint[] | undefined
export function hasResumeAction(passage:string): boolean
export function resumePointQuote(point:Pick<ResumePoint,'text'|'start'>, quote:string): {quote:string;start:number;end:number}|undefined
export function resumeSectionHeading(value:string): ResumePoint['setting']|'background'|undefined
export function reflowResumePoint(text:string): string
export function reflowPdfResume(text:string,keepPages?:boolean): string
