Feature: Visual design from Figma
  As a user
  I want the task manager to follow the Figma design
  So that the app looks consistent and modern

  Background:
    Given I am on the task management application

  Scenario: Primary actions use the design purple
    Then the "New task" button has the background colour "#5f33e1"

  Scenario: Status badges in the task list are colour-coded
    Given the following tasks exist:
      | title | start date | status      | story points |
      | Plan  | 2026-12-10 | To Do       | 3            |
      | Build | 2026-12-11 | In Progress | 5            |
      | Ship  | 2026-12-12 | Done        | 8            |
    When I open the task list
    Then the list badge of the task "Plan" is shown with the "To Do" colour
    And the list badge of the task "Build" is shown with the "In Progress" colour
    And the list badge of the task "Ship" is shown with the "Done" colour
