Feature: Kanban board view
  As a user
  I want to see my tasks in columns by status and drag them around
  So that I can put them in my own order and change their status at a glance

  Background:
    Given I am on the task management application

  Scenario: Switch to the board view
    When I switch to the Board view
    Then I see the board columns "Pending", "In Progress" and "Completed"

  Scenario: Tasks appear in the column of their status
    Given the following tasks exist:
      | title | start date | status      | story points |
      | Plan  | 2026-12-10 | To Do       | 3            |
      | Build | 2026-12-11 | In Progress | 5            |
      | Ship  | 2026-12-12 | Done        | 8            |
    When I switch to the Board view
    Then the column "Pending" contains only the tasks "Plan"
    And the column "In Progress" contains only the tasks "Build"
    And the column "Completed" contains only the tasks "Ship"

  Scenario: Cards in a column are sorted by start date
    Given the following tasks exist:
      | title  | start date | status | story points |
      | Second | 2026-12-12 | To Do  | 3            |
      | First  | 2026-12-10 | To Do  | 3            |
    When I switch to the Board view
    Then the column "Pending" contains only the tasks "First, Second"

  Scenario: Each column shows how many tasks it has
    Given the following tasks exist:
      | title | start date | status | story points |
      | Plan  | 2026-12-10 | To Do  | 3            |
      | Draft | 2026-12-11 | To Do  | 2            |
    When I switch to the Board view
    Then the column "Pending" shows the count "2"
    And the column "In Progress" shows the count "0"

  Scenario: An empty column says it has no tasks
    When I switch to the Board view
    Then the column "Completed" shows the text "No tasks"

  Scenario: A card shows the due date and story points
    Given a task exists with title "Write spec", start date "2026-12-10", due date "2026-12-15", description "", status "To Do" and story points "8"
    When I switch to the Board view
    Then the card "Write spec" shows "Due 2026-12-15"
    And the card "Write spec" shows "8 pts"

  Scenario: Select a task on the board
    Given a task exists with title "Write spec", start date "2026-12-10", due date "2026-12-15", description "Draft the feature", status "In Progress" and story points "8"
    When I switch to the Board view
    And I click the card "Write spec"
    Then I see the title "Write spec"
    And I see the description "Draft the feature"

  Scenario: A new task created on the board appears in its column
    When I switch to the Board view
    And I create a task with the following data:
      | title      | due date | description | status      | story points |
      | Write spec |          |             | In Progress | 3            |
    Then the column "In Progress" contains only the tasks "Write spec"

  Scenario: Changing the status moves the task to another column
    Given a task exists with title "Write spec"
    When I edit the task "Write spec" and change it to:
      | title      | status | story points |
      | Write spec | Done   | 3            |
    And I switch to the Board view
    Then the column "Completed" contains only the tasks "Write spec"
    And the column "Pending" shows the count "0"

  Scenario: Switch back to the list view
    When I switch to the Board view
    And I switch to the List view
    Then the task list is shown

  Scenario: Reorder cards inside a column by drag and drop
    Given the following tasks exist:
      | title | start date | status | story points |
      | Plan  | 2026-12-10 | To Do  | 3            |
      | Draft | 2026-12-11 | To Do  | 2            |
      | Check | 2026-12-12 | To Do  | 1            |
    When I switch to the Board view
    And I drag the card Check above the card Plan
    Then the column "Pending" contains only the tasks "Check, Plan, Draft"

  Scenario: The order is kept after reloading the page
    Given the following tasks exist:
      | title | start date | status | story points |
      | Plan  | 2026-12-10 | To Do  | 3            |
      | Draft | 2026-12-11 | To Do  | 2            |
    When I switch to the Board view
    And I drag the card Draft above the card Plan
    And I reload the page
    And I switch to the Board view
    Then the column "Pending" contains only the tasks "Draft, Plan"

  Scenario: Drag a card to a position in another column
    Given the following tasks exist:
      | title | start date | status      | story points |
      | Plan  | 2026-12-10 | To Do       | 3            |
      | Build | 2026-12-11 | In Progress | 5            |
      | Test  | 2026-12-12 | In Progress | 2            |
    When I switch to the Board view
    And I drag the card Plan above the card Test
    Then the column "In Progress" contains only the tasks "Build, Plan, Test"
    And the column "Pending" shows the count "0"
    And the column "In Progress" shows the count "3"

  Scenario: Drag a card into an empty column
    Given a task exists with title "Write spec"
    When I switch to the Board view
    And I drag the card Write spec to the column Completed
    Then the column "Completed" contains only the tasks "Write spec"
    And the column "Pending" shows the text "No tasks"

  Scenario: A card dropped on the empty part of a column goes to the bottom
    Given the following tasks exist:
      | title | start date | status | story points |
      | Plan  | 2026-12-10 | To Do  | 3            |
      | Ship  | 2026-12-12 | Done   | 8            |
    When I switch to the Board view
    And I drag the card Plan to the column Completed
    Then the column "Completed" contains only the tasks "Ship, Plan"

  Scenario: Dropping a card outside the columns changes nothing
    Given a task exists with title "Write spec"
    When I switch to the Board view
    And I drag the card Write spec outside the columns
    Then the column "Pending" contains only the tasks "Write spec"

  Scenario: The new status is shown in the list and calendar views
    Given today is "2026-12-10"
    And the following tasks exist:
      | title | start date | status | story points |
      | Plan  | 2026-12-10 | To Do  | 3            |
    When I switch to the Board view
    And I drag the card Plan to the column Completed
    And I switch to the List view
    Then the list badge of the task "Plan" is shown with the "Done" colour
    When I switch to the Calendar view
    Then the task "Plan" is shown with the "Done" colour

  Scenario: The details panel shows the new status of the selected task
    Given a task exists with title "Write spec"
    When I switch to the Board view
    And I click the card "Write spec"
    And I drag the card Write spec to the column In Progress
    Then I see the status "In Progress"

  Scenario: Another open browser tab is updated
    Given a task exists with title "Write spec"
    And the application is also open in a second browser tab on the Board view
    When I switch to the Board view
    And I drag the card Write spec to the column Completed
    Then in the second tab the column "Completed" contains only the tasks "Write spec"

  Scenario: Move and reorder a card with the keyboard
    Given the following tasks exist:
      | title | start date | status      | story points |
      | Plan  | 2026-12-10 | To Do       | 3            |
      | Build | 2026-12-11 | In Progress | 5            |
    When I switch to the Board view
    And I press Shift+ArrowRight on the card Plan
    Then the column "In Progress" contains only the tasks "Build, Plan"
    When I press Shift+ArrowUp on the card Plan
    Then the column "In Progress" contains only the tasks "Plan, Build"

  Scenario: A new task goes to the bottom of a column that was reordered
    Given today is "2026-12-10"
    And the following tasks exist:
      | title | start date | status | story points |
      | Plan  | 2026-12-11 | To Do  | 3            |
      | Draft | 2026-12-12 | To Do  | 2            |
    When I switch to the Board view
    And I drag the card Draft above the card Plan
    And I create a task with the following data:
      | title      | due date | description | status | story points |
      | Write spec |          |             | To Do  | 3            |
    Then the column "Pending" contains only the tasks "Draft, Plan, Write spec"
