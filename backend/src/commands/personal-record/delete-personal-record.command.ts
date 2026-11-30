export class DeletePersonalRecordCommand {
  constructor(
    public readonly userId: string,
    public readonly recordId: string,
  ) {}
}
