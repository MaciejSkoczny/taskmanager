Feature: Calendar view
  As a user
  I want to see my tasks in a monthly calendar and drag them to other dates
  So that I can see what is planned for each day and reschedule it quickly

  Background:
    Given I am on the task management application

  Scenario: Switch to the calendar view
    Given today is "2026-12-18"
    When I switch to the Calendar view
    Then I see the calendar for "December 2026"
    And the day "2026-12-18" is marked as today

  Scenario: Go to the next month
    Given today is "2026-12-18"
    When I switch to the Calendar view
    And I go to the next month
    Then I see the calendar for "January 2027"

  Scenario: Go to the previous month
    Given today is "2026-12-18"
    When I switch to the Calendar view
    And I go to the previous month
    Then I see the calendar for "November 2026"

  Scenario: Return to the current month
    Given today is "2026-12-18"
    When I switch to the Calendar view
    And I go to the next month
    And I go to the next month
    And I return to today
    Then I see the calendar for "December 2026"

  Scenario: A task with a due date appears on every day from start to due date
    Given today is "2026-12-18"
    And a task exists with title "Write spec", start date "2026-12-10", due date "2026-12-12", description "", status "To Do" and story points "3"
    When I switch to the Calendar view
    Then the task "Write spec" appears on "2026-12-10"
    And the task "Write spec" appears on "2026-12-11"
    And the task "Write spec" appears on "2026-12-12"
    And the task "Write spec" does not appear on "2026-12-09"
    And the task "Write spec" does not appear on "2026-12-13"

  Scenario: A task without a due date appears only on its start date
    Given today is "2026-12-18"
    And a task exists with title "Write spec", start date "2026-12-10", due date "", description "", status "To Do" and story points "3"
    When I switch to the Calendar view
    Then the task "Write spec" appears on "2026-12-10"
    And the task "Write spec" does not appear on "2026-12-11"

  Scenario: A task spanning two months appears in both months
    Given today is "2026-12-18"
    And a task exists with title "Write spec", start date "2026-12-30", due date "2027-01-02", description "", status "To Do" and story points "3"
    When I switch to the Calendar view
    Then the task "Write spec" appears on "2026-12-30"
    When I go to the next month
    Then the task "Write spec" appears on "2027-01-02"

  Scenario: Tasks are not shown in months they do not fall in
    Given today is "2026-12-18"
    And a task exists with title "Write spec", start date "2026-12-10", due date "2026-12-10", description "", status "To Do" and story points "3"
    When I switch to the Calendar view
    And I go to the next month
    Then the task "Write spec" is not shown in the calendar

  Scenario: Tasks are colour-coded by status
    Given today is "2026-12-18"
    And the following tasks exist:
      | title      | start date | status      | story points |
      | Plan       | 2026-12-10 | To Do       | 3            |
      | Build      | 2026-12-11 | In Progress | 5            |
      | Ship       | 2026-12-12 | Done        | 8            |
    When I switch to the Calendar view
    Then the task "Plan" is shown with the "To Do" colour
    And the task "Build" is shown with the "In Progress" colour
    And the task "Ship" is shown with the "Done" colour

  Scenario: Select a task in the calendar
    Given today is "2026-12-18"
    And a task exists with title "Write spec", start date "2026-12-10", due date "2026-12-12", description "Draft the feature", status "In Progress" and story points "8"
    When I switch to the Calendar view
    And I click the task "Write spec" on "2026-12-11"
    Then I see the title "Write spec"
    And I see the description "Draft the feature"

  Scenario: Switch back to the list view
    Given a task exists with title "Write spec"
    When I switch to the Calendar view
    And I switch to the List view
    Then the task list is shown

  Scenario: Drag a task to another day
    Given today is "2026-12-18"
    And a task exists with title "Write spec", start date "2026-12-10", due date "", description "", status "To Do" and story points "3"
    When I switch to the Calendar view
    And I drag the task "Write spec" from "2026-12-10" to "2026-12-15"
    Then the task "Write spec" is stored with start date "2026-12-15" and due date ""
    And the task "Write spec" appears on "2026-12-15"
    And the task "Write spec" does not appear on "2026-12-10"

  Scenario: Dragging any day of a task moves the whole task
    Given today is "2026-12-18"
    And a task exists with title "Write spec", start date "2026-12-10", due date "2026-12-12", description "", status "To Do" and story points "3"
    When I switch to the Calendar view
    And I drag the task "Write spec" from "2026-12-11" to "2026-12-16"
    Then the task "Write spec" is stored with start date "2026-12-15" and due date "2026-12-17"

  Scenario: A moved task keeps its status and other data
    Given today is "2026-12-18"
    And a task exists with title "Write spec", start date "2026-12-10", due date "2026-12-12", description "", status "Done" and story points "3"
    When I switch to the Calendar view
    And I drag the task "Write spec" from "2026-12-10" to "2026-12-14"
    Then the task "Write spec" is stored with start date "2026-12-14" and due date "2026-12-16"
    And the task "Write spec" is shown with the "Done" colour

  Scenario: Drag a task to another month
    Given today is "2026-12-18"
    And a task exists with title "Write spec", start date "2026-12-10", due date "2026-12-12", description "", status "To Do" and story points "3"
    When I switch to the Calendar view
    And I drag the task "Write spec" from "2026-12-10" over Next month and drop it on "2027-01-05"
    Then I see the calendar for "January 2027"
    And the task "Write spec" is stored with start date "2027-01-05" and due date "2027-01-07"

  Scenario: Drag a task to an earlier month
    Given today is "2026-12-18"
    And a task exists with title "Write spec", start date "2026-12-10", due date "", description "", status "To Do" and story points "3"
    When I switch to the Calendar view
    And I drag the task "Write spec" from "2026-12-10" over Previous month and drop it on "2026-11-20"
    Then the task "Write spec" is stored with start date "2026-11-20" and due date ""

  Scenario: Drag the end of a task to change the due date
    Given today is "2026-12-18"
    And a task exists with title "Write spec", start date "2026-12-10", due date "2026-12-12", description "", status "To Do" and story points "3"
    When I switch to the Calendar view
    And I drag the end of the task "Write spec" to "2026-12-18"
    Then the task "Write spec" is stored with start date "2026-12-10" and due date "2026-12-18"

  Scenario: Drag the end of a task without a due date to give it one
    Given today is "2026-12-18"
    And a task exists with title "Write spec", start date "2026-12-10", due date "", description "", status "To Do" and story points "3"
    When I switch to the Calendar view
    And I drag the end of the task "Write spec" to "2026-12-13"
    Then the task "Write spec" is stored with start date "2026-12-10" and due date "2026-12-13"

  Scenario: Drag the start of a task to change the start date
    Given today is "2026-12-18"
    And a task exists with title "Write spec", start date "2026-12-10", due date "2026-12-12", description "", status "To Do" and story points "3"
    When I switch to the Calendar view
    And I drag the start of the task "Write spec" to "2026-12-07"
    Then the task "Write spec" is stored with start date "2026-12-07" and due date "2026-12-12"

  Scenario: The due date cannot be dragged before the start date
    Given today is "2026-12-18"
    And a task exists with title "Write spec", start date "2026-12-10", due date "2026-12-12", description "", status "To Do" and story points "3"
    When I switch to the Calendar view
    And I drag the end of the task "Write spec" to "2026-12-07"
    Then the task "Write spec" is stored with start date "2026-12-10" and due date "2026-12-10"

  Scenario: The start date cannot be dragged after the due date
    Given today is "2026-12-18"
    And a task exists with title "Write spec", start date "2026-12-10", due date "2026-12-12", description "", status "To Do" and story points "3"
    When I switch to the Calendar view
    And I drag the start of the task "Write spec" to "2026-12-16"
    Then the task "Write spec" is stored with start date "2026-12-12" and due date "2026-12-12"

  Scenario: Dropping a task outside the days changes nothing
    Given today is "2026-12-18"
    And a task exists with title "Write spec", start date "2026-12-10", due date "2026-12-12", description "", status "To Do" and story points "3"
    When I switch to the Calendar view
    And I drag the task "Write spec" from "2026-12-10" outside the days
    Then the task "Write spec" is stored with start date "2026-12-10" and due date "2026-12-12"

  Scenario: Move a task with the keyboard
    Given today is "2026-12-18"
    And a task exists with title "Write spec", start date "2026-12-10", due date "2026-12-12", description "", status "To Do" and story points "3"
    When I switch to the Calendar view
    And I press Shift+ArrowRight on the task "Write spec" on "2026-12-10"
    And I press Shift+ArrowDown on the task "Write spec" on "2026-12-11"
    Then the task "Write spec" is stored with start date "2026-12-18" and due date "2026-12-20"

  Scenario: Change the due date with the keyboard
    Given today is "2026-12-18"
    And a task exists with title "Write spec", start date "2026-12-10", due date "2026-12-12", description "", status "To Do" and story points "3"
    When I switch to the Calendar view
    And I press Alt+Shift+ArrowRight on the task "Write spec" on "2026-12-10"
    Then the task "Write spec" is stored with start date "2026-12-10" and due date "2026-12-13"

  Scenario: A date change that cannot be saved is reported
    Given today is "2026-12-18"
    And a task exists with title "Write spec", start date "2026-12-10", due date "", description "", status "To Do" and story points "3"
    When I switch to the Calendar view
    And the server does not answer API requests
    And I drag the task "Write spec" from "2026-12-10" to "2026-12-15"
    Then I see the application error "Could not reach the server"
    And the task "Write spec" appears on "2026-12-10"
