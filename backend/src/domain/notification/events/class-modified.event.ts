export class ClassModifiedEvent {
  constructor(
    public readonly gymId: string,
    public readonly classId: string,
    public readonly classTypeName: string,
    public readonly changes: {
      movedTo?: { date: string; time: string };
      relocated?: boolean;
    },
    public readonly bookedUserIds: string[],
  ) {}
}
